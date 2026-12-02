export type EventStatus = 'confirmed' | 'drawn';

export interface EventDetails {
  title: string;
  revealDate: string;
  suggestedValue: string;
  notes: string;
}

export interface OrganizerParticipant {
  id: number;
  name: string;
  hasViewed: boolean;
  viewedAt: string | null;
}

export interface OrganizerEventResponse {
  code: string;
  status: EventStatus;
  details: EventDetails;
  participants: OrganizerParticipant[];
  createdAt: string;
  drawnAt: string | null;
}

export interface PublicParticipant {
  id: number;
  name: string;
}

export interface PublicEventResponse {
  code: string;
  details: EventDetails;
  participants: PublicParticipant[];
}

export interface RevealResponse {
  participantId: number;
  participantName: string;
  secretFriendName: string;
}

export interface CreateEventPayload {
  details: Partial<EventDetails>;
  rawNames: string;
}

export interface ApiErrorResponse {
  error: string;
  duplicates?: string[];
}
