import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DatabaseSync } from 'node:sqlite';
import { createApp } from '../app.js';

describe('API de Amigo Secreto', () => {
  let app: ReturnType<typeof createApp>['app'];
  let db: DatabaseSync;

  beforeEach(() => {
    const ctx = createApp({ dbPath: ':memory:', serveStatic: false });
    app = ctx.app;
    db = ctx.db;
  });

  afterEach(() => {
    db.close();
  });

  it('inicia sem evento cadastrado', async () => {
    const res = await request(app).get('/api/event');
    expect(res.status).toBe(200);
    expect(res.body.event).toBeNull();
  });

  it('valida mínimo de participantes e nomes duplicados ao confirmar', async () => {
    const oneRes = await request(app).post('/api/event').send({
      rawNames: 'Somente Ana',
      details: {},
    });
    expect(oneRes.status).toBe(400);

    const dupRes = await request(app).post('/api/event').send({
      rawNames: 'Ana\nBruno\nana',
      details: {},
    });
    expect(dupRes.status).toBe(400);
    expect(dupRes.body.duplicates).toEqual(['Ana']);
  });

  it('executa fluxo completo: confirmar -> editar -> sortear -> revelar -> acompanhar -> resetar', async () => {
    // 1. Confirma nomes inicialmente
    const firstConfirm = await request(app)
      .post('/api/event')
      .send({
        details: {
          title: 'Amigo Secreto da Firma',
          revealDate: '2026-12-20',
          suggestedValue: 'R$ 50',
          notes: 'Sem meias!',
        },
        rawNames: 'Carlos\nAna\nBruno',
      });

    expect(firstConfirm.status).toBe(201);
    expect(firstConfirm.body.event.status).toBe('confirmed');
    expect(firstConfirm.body.event.participants).toHaveLength(3);

    // 2. Edita lista antes de sortear (adiciona Diana)
    const editConfirm = await request(app)
      .post('/api/event')
      .send({
        details: {
          title: 'Amigo Secreto da Firma',
          revealDate: '2026-12-20',
          suggestedValue: 'R$ 60',
          notes: 'Embrulhar sem nome',
        },
        rawNames: 'Carlos\nAna\nBruno\nDiana',
      });

    expect(editConfirm.status).toBe(201);
    expect(editConfirm.body.event.participants).toHaveLength(4);
    expect(editConfirm.body.event.details.suggestedValue).toBe('R$ 60');

    // Antes de sortear, link público ainda não está disponível
    const preDrawPublic = await request(app).get(
      `/api/sorteio/${editConfirm.body.event.code}`
    );
    expect(preDrawPublic.status).toBe(404);

    // 3. Inicia o sorteio
    const drawRes = await request(app).post('/api/event/draw');
    expect(drawRes.status).toBe(200);
    expect(drawRes.body.event.status).toBe('drawn');
    expect(drawRes.body.event.drawnAt).toBeTruthy();

    const code: string = drawRes.body.event.code;

    // Garante que GET /api/event NUNCA vaza os pares sorteados
    const orgRes = await request(app).get('/api/event');
    expect(orgRes.status).toBe(200);
    for (const p of orgRes.body.event.participants) {
      expect(p).not.toHaveProperty('assigned_participant_id');
      expect(p).not.toHaveProperty('assignedParticipantId');
      expect(p).not.toHaveProperty('secretFriendName');
      expect(p.hasViewed).toBe(false);
    }

    // Não permite sobrescrever evento já sorteado sem resetar
    const overwriteRes = await request(app).post('/api/event').send({
      rawNames: 'X\nY',
      details: {},
    });
    expect(overwriteRes.status).toBe(409);

    // 4. Participante acessa o link compartilhado
    const pubRes = await request(app).get(`/api/sorteio/${code}`);
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.event.details.title).toBe('Amigo Secreto da Firma');
    expect(pubRes.body.event.details.suggestedValue).toBe('R$ 60');
    expect(pubRes.body.event.details.notes).toBe('Embrulhar sem nome');
    // Lista ordenada alfabeticamente e sem status de visualização
    expect(
      pubRes.body.event.participants.map((p: { name: string }) => p.name)
    ).toEqual(['Ana', 'Bruno', 'Carlos', 'Diana']);
    for (const p of pubRes.body.event.participants) {
      expect(p).not.toHaveProperty('hasViewed');
      expect(p).not.toHaveProperty('viewedAt');
    }

    // 5. Cada participante confirma seu nome e revela seu amigo secreto
    const drawnNames = new Set<string>();
    const revealedById = new Map<number, string>();

    for (const p of pubRes.body.event.participants as { id: number; name: string }[]) {
      const revealRes = await request(app)
        .post(`/api/sorteio/${code}/reveal`)
        .send({ participantId: p.id });

      expect(revealRes.status).toBe(200);
      expect(revealRes.body.participantName).toBe(p.name);
      expect(revealRes.body.secretFriendName).not.toBe(p.name);

      drawnNames.add(revealRes.body.secretFriendName);
      revealedById.set(p.id, revealRes.body.secretFriendName);
    }

    // Todos foram sorteados exatamente uma vez
    expect(drawnNames.size).toBe(4);

    // Permite re-visualizar sem bloqueio, devolvendo exatamente o mesmo amigo secreto
    const firstParticipant = pubRes.body.event.participants[0] as {
      id: number;
      name: string;
    };
    const secondReveal = await request(app)
      .post(`/api/sorteio/${code}/reveal`)
      .send({ participantId: firstParticipant.id });
    expect(secondReveal.status).toBe(200);
    expect(secondReveal.body.secretFriendName).toBe(
      revealedById.get(firstParticipant.id)
    );

    // 6. Organizador vê que todos já consultaram (sem ver os pares)
    const orgAfter = await request(app).get('/api/event');
    expect(orgAfter.status).toBe(200);
    expect(
      orgAfter.body.event.participants.every(
        (p: { hasViewed: boolean }) => p.hasViewed === true
      )
    ).toBe(true);

    // 7. Organizador reseta o sorteio
    const delRes = await request(app).delete('/api/event');
    expect(delRes.status).toBe(204);

    const orgReset = await request(app).get('/api/event');
    expect(orgReset.body.event).toBeNull();

    // Link antigo passa a retornar 404
    const oldLinkRes = await request(app).get(`/api/sorteio/${code}`);
    expect(oldLinkRes.status).toBe(404);
  });
});
