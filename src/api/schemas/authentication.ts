import { z } from 'zod';

export type AuthTokenRequest = {
  username?: string;
  password?: string;
  remember_me?: boolean;
};

export type LongLivedTokenCreateRequest = {
  name: string;
  integrationId?: string;
};

export type InvitationCreateRequest = {
  uses: number;
  groupId?: string | null;
  householdId?: string | null;
};

export type UserCreateRequest = {
  group?: string | null;
  household?: string | null;
  groupToken?: string | null;
  email: string;
  username: string;
  fullName: string;
  password: string;
  passwordConfirm: string;
  advanced?: boolean;
  private?: boolean;
  seedData?: boolean;
  locale?: string;
};

export type AuthMethod = 'Mealie' | 'LDAP' | 'OIDC' | 'ReverseProxy';

export type TokenMetadataInput = {
  name: string;
  id: number;
  createdAt?: string | null;
};

export type UserOutInput = {
  id: string;
  username?: string | null;
  fullName?: string | null;
  email: string;
  authMethod?: AuthMethod;
  admin?: boolean;
  group: string;
  household: string;
  advanced?: boolean;
  showAnnouncements?: boolean;
  lastReadAnnouncement?: string | null;
  canInvite?: boolean;
  canManage?: boolean;
  canManageHousehold?: boolean;
  canOrganize?: boolean;
  groupId: string;
  groupSlug: string;
  householdId: string;
  householdSlug: string;
  tokens?: TokenMetadataInput[] | null;
  cacheKey: string;
};

const dateTime = z.iso.datetime({ offset: true });

export const sessionTokenResponseSchema = z.object({
  access_token: z.string(),
  token_type: z.string(),
  expires_in: z.number(),
}).passthrough();

export const longLivedTokenResponseSchema = z.object({
  name: z.string(),
  id: z.int(),
  createdAt: dateTime.nullable(),
  token: z.string(),
}).passthrough();

export const deleteTokenResponseSchema = z.object({
  tokenDelete: z.string(),
}).passthrough();

export const invitationResponseSchema = z.object({
  token: z.string(),
  usesLeft: z.int(),
  groupId: z.uuid(),
  householdId: z.uuid(),
}).passthrough();

const tokenMetadataOutputSchema = z.object({
  name: z.string(),
  id: z.int(),
  createdAt: dateTime.nullable(),
}).passthrough();

export const userResponseSchema = z.object({
  id: z.uuidv4(),
  username: z.string().nullable(),
  fullName: z.string().nullable(),
  email: z.string(),
  authMethod: z.enum(['Mealie', 'LDAP', 'OIDC', 'ReverseProxy']),
  admin: z.boolean(),
  group: z.string(),
  household: z.string(),
  advanced: z.boolean(),
  showAnnouncements: z.boolean(),
  lastReadAnnouncement: z.string().nullable(),
  canInvite: z.boolean(),
  canManage: z.boolean(),
  canManageHousehold: z.boolean(),
  canOrganize: z.boolean(),
  groupId: z.uuidv4(),
  groupSlug: z.string(),
  householdId: z.uuidv4(),
  householdSlug: z.string(),
  tokens: z.array(tokenMetadataOutputSchema).nullable(),
  cacheKey: z.string(),
}).passthrough();