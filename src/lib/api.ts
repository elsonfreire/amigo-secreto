import type {
  ApiErrorResponse,
  CreateEventPayload,
  OrganizerEventResponse,
  PublicEventResponse,
  RevealResponse,
} from '../../shared/types';

export class ApiError extends Error {
  readonly status: number;
  readonly duplicates?: string[];

  constructor(status: number, message: string, duplicates?: string[]) {
    super(message);
    this.status = status;
    this.duplicates = duplicates;
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json().catch(() => ({}))) as Partial<ApiErrorResponse> & T;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      data.error ?? 'Ocorreu um erro ao se comunicar com o servidor.',
      data.duplicates
    );
  }

  return data;
}

export async function getOrganizerEvent(): Promise<OrganizerEventResponse | null> {
  const data = await request<{ event: OrganizerEventResponse | null }>('/api/event');
  return data.event;
}

export async function confirmOrganizerEvent(
  payload: CreateEventPayload
): Promise<OrganizerEventResponse> {
  const data = await request<{ event: OrganizerEventResponse }>('/api/event', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return data.event;
}

export async function drawOrganizerEvent(): Promise<OrganizerEventResponse> {
  const data = await request<{ event: OrganizerEventResponse }>('/api/event/draw', {
    method: 'POST',
  });
  return data.event;
}

export async function resetOrganizerEvent(): Promise<void> {
  await request<void>('/api/event', {
    method: 'DELETE',
  });
}

export async function getPublicEvent(code: string): Promise<PublicEventResponse> {
  const data = await request<{ event: PublicEventResponse }>(
    `/api/sorteio/${encodeURIComponent(code)}`
  );
  return data.event;
}

export async function revealParticipant(
  code: string,
  participantId: number
): Promise<RevealResponse> {
  return request<RevealResponse>(`/api/sorteio/${encodeURIComponent(code)}/reveal`, {
    method: 'POST',
    body: JSON.stringify({ participantId }),
  });
}
