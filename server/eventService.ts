import { randomBytes } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
  CreateEventPayload,
  EventDetails,
  EventStatus,
  OrganizerEventResponse,
  PublicEventResponse,
  RevealResponse,
} from '../shared/types.js';
import { generateDerangement } from './lib/derangement.js';
import { parseAndValidateNames } from './lib/names.js';

export class HttpError extends Error {
  readonly status: number;
  readonly duplicates?: string[];

  constructor(status: number, message: string, duplicates?: string[]) {
    super(message);
    this.status = status;
    this.duplicates = duplicates;
  }
}

interface EventRow {
  id: number;
  code: string;
  title: string;
  reveal_date: string;
  suggested_value: string;
  notes: string;
  status: EventStatus;
  created_at: string;
  drawn_at: string | null;
}

interface ParticipantOrganizerRow {
  id: number;
  name: string;
  viewed_at: string | null;
}

interface RevealRow {
  participant_id: number;
  participant_name: string;
  viewed_at: string | null;
  secret_friend_name: string | null;
}

function sanitizeDetails(raw?: Partial<EventDetails>): EventDetails {
  return {
    title: typeof raw?.title === 'string' ? raw.title.trim().slice(0, 120) : '',
    revealDate: typeof raw?.revealDate === 'string' ? raw.revealDate.trim().slice(0, 40) : '',
    suggestedValue:
      typeof raw?.suggestedValue === 'string' ? raw.suggestedValue.trim().slice(0, 80) : '',
    notes: typeof raw?.notes === 'string' ? raw.notes.trim().slice(0, 1000) : '',
  };
}

function rowToDetails(row: EventRow): EventDetails {
  return {
    title: row.title,
    revealDate: row.reveal_date,
    suggestedValue: row.suggested_value,
    notes: row.notes,
  };
}

export class EventService {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  private runInTransaction<T>(fn: () => T): T {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  getCurrentEvent(): OrganizerEventResponse | null {
    const event = this.db
      .prepare('SELECT * FROM events ORDER BY id DESC LIMIT 1')
      .get() as EventRow | undefined;

    if (!event) {
      return null;
    }

    const participants = this.db
      .prepare('SELECT id, name, viewed_at FROM participants WHERE event_id = ? ORDER BY id ASC')
      .all(event.id) as unknown as ParticipantOrganizerRow[];

    return {
      code: event.code,
      status: event.status,
      details: rowToDetails(event),
      participants: participants.map((p) => ({
        id: p.id,
        name: p.name,
        hasViewed: p.viewed_at !== null,
        viewedAt: p.viewed_at,
      })),
      createdAt: event.created_at,
      drawnAt: event.drawn_at,
    };
  }

  saveConfirmedEvent(payload: CreateEventPayload): OrganizerEventResponse {
    const parsed = parseAndValidateNames(payload?.rawNames);
    if (!parsed.ok) {
      throw new HttpError(400, parsed.error, parsed.duplicates);
    }

    const details = sanitizeDetails(payload?.details);

    this.runInTransaction(() => {
      const existing = this.db
        .prepare('SELECT id, status FROM events ORDER BY id DESC LIMIT 1')
        .get() as { id: number; status: EventStatus } | undefined;

      if (existing && existing.status === 'drawn') {
        throw new HttpError(
          409,
          'Já existe um sorteio realizado. Resete o evento atual antes de criar um novo.'
        );
      }

      if (existing) {
        this.db.prepare('DELETE FROM events WHERE id = ?').run(existing.id);
      }

      const code = randomBytes(5).toString('hex');
      const now = new Date().toISOString();

      const insertEvent = this.db.prepare(`
        INSERT INTO events (code, title, reveal_date, suggested_value, notes, status, created_at)
        VALUES (?, ?, ?, ?, ?, 'confirmed', ?)
      `);
      const info = insertEvent.run(
        code,
        details.title,
        details.revealDate,
        details.suggestedValue,
        details.notes,
        now
      );
      const eventId = Number(info.lastInsertRowid);

      const insertParticipant = this.db.prepare(`
        INSERT INTO participants (event_id, name, normalized_name)
        VALUES (?, ?, ?)
      `);

      for (const participant of parsed.names) {
        insertParticipant.run(eventId, participant.name, participant.normalizedName);
      }
    });

    const created = this.getCurrentEvent();
    if (!created) {
      throw new HttpError(500, 'Não foi possível carregar o evento recém-criado.');
    }
    return created;
  }

  drawCurrentEvent(): OrganizerEventResponse {
    this.runInTransaction(() => {
      const event = this.db
        .prepare('SELECT id, status FROM events ORDER BY id DESC LIMIT 1')
        .get() as { id: number; status: EventStatus } | undefined;

      if (!event) {
        throw new HttpError(404, 'Nenhum evento confirmado encontrado para sortear.');
      }

      if (event.status === 'drawn') {
        throw new HttpError(409, 'O sorteio já foi realizado.');
      }

      const participants = this.db
        .prepare('SELECT id FROM participants WHERE event_id = ? ORDER BY id ASC')
        .all(event.id) as unknown as { id: number }[];

      if (participants.length < 2) {
        throw new HttpError(400, 'São necessários pelo menos 2 participantes para o sorteio.');
      }

      const ids = participants.map((p) => p.id);
      const assignments = generateDerangement(ids);

      const updateAssignment = this.db.prepare(
        'UPDATE participants SET assigned_participant_id = ? WHERE id = ?'
      );

      for (const [giverId, receiverId] of assignments.entries()) {
        updateAssignment.run(receiverId, giverId);
      }

      const drawnAt = new Date().toISOString();
      this.db
        .prepare("UPDATE events SET status = 'drawn', drawn_at = ? WHERE id = ?")
        .run(drawnAt, event.id);
    });

    const updated = this.getCurrentEvent();
    if (!updated) {
      throw new HttpError(500, 'Não foi possível carregar o sorteio realizado.');
    }
    return updated;
  }

  resetCurrentEvent(): void {
    this.runInTransaction(() => {
      this.db.exec('DELETE FROM events');
    });
  }

  getPublicEventByCode(code: string): PublicEventResponse {
    const trimmedCode = code.trim();
    const event = this.db
      .prepare("SELECT * FROM events WHERE code = ? AND status = 'drawn'")
      .get(trimmedCode) as EventRow | undefined;

    if (!event) {
      throw new HttpError(
        404,
        'Sorteio não encontrado. Verifique o link ou confirme com o organizador.'
      );
    }

    const participants = this.db
      .prepare('SELECT id, name FROM participants WHERE event_id = ?')
      .all(event.id) as unknown as { id: number; name: string }[];

    participants.sort((a, b) =>
      a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' })
    );

    return {
      code: event.code,
      details: rowToDetails(event),
      participants,
    };
  }

  revealSecretFriend(code: string, participantId: number): RevealResponse {
    if (!Number.isInteger(participantId) || participantId <= 0) {
      throw new HttpError(400, 'Participante inválido.');
    }

    const trimmedCode = code.trim();
    const event = this.db
      .prepare("SELECT id FROM events WHERE code = ? AND status = 'drawn'")
      .get(trimmedCode) as { id: number } | undefined;

    if (!event) {
      throw new HttpError(
        404,
        'Sorteio não encontrado. Verifique o link ou confirme com o organizador.'
      );
    }

    const row = this.db
      .prepare(`
        SELECT
          p.id AS participant_id,
          p.name AS participant_name,
          p.viewed_at AS viewed_at,
          target.name AS secret_friend_name
        FROM participants p
        LEFT JOIN participants target ON target.id = p.assigned_participant_id
        WHERE p.id = ? AND p.event_id = ?
      `)
      .get(participantId, event.id) as RevealRow | undefined;

    if (!row || !row.secret_friend_name) {
      throw new HttpError(404, 'Participante não encontrado neste sorteio.');
    }

    if (row.viewed_at === null) {
      this.db
        .prepare('UPDATE participants SET viewed_at = ? WHERE id = ?')
        .run(new Date().toISOString(), row.participant_id);
    }

    return {
      participantId: row.participant_id,
      participantName: row.participant_name,
      secretFriendName: row.secret_friend_name,
    };
  }
}
