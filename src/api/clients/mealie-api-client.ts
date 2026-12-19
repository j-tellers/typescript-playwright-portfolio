import type { APIRequestContext } from '@playwright/test';
import { mealieBaseUrl } from '../../config/config';
import { HttpClient, type RequestOptions } from './http-client';
import type {
  RecipeCreateRequest,
  RecipePatchRequest,
  RecipeReplaceRequest,
  RecipeListParams,
} from '../schemas/recipes';
import type { FoodCreateRequest, FoodListParams } from '../schemas/foods';
import type { ShoppingListAddRecipeRequest } from '../schemas/shopping-lists';
import type {
  AuthTokenRequest,
  InvitationCreateRequest,
  LongLivedTokenCreateRequest,
  UserCreateRequest,
  UserOutInput,
} from '../schemas/authentication';

interface MealieUser {
  id: string;
  username: string;
  email: string;
  admin: boolean;
  group: string;
  household: string;
}

type RecipeRequestOptions = Omit<RequestOptions, 'body'>;
type AuthRequestOptions = Omit<RequestOptions, 'body' | 'form'>;
type FoodListRequestOptions = Omit<RequestOptions, 'body' | 'form' | 'params'>;

export class MealieHttpClient extends HttpClient {
  constructor(
    requestContext: APIRequestContext,
    baseUrl = mealieBaseUrl,
    defaultTimeoutMs?: number,
    headers?: Record<string, string>,
  ) {
    super(requestContext, baseUrl, defaultTimeoutMs, headers);
  }

  createRecipe(body: RecipeCreateRequest, options?: RecipeRequestOptions) {
    return this.createRecipeRaw(body, options);
  }

  createRecipeRaw(body: unknown, options?: RecipeRequestOptions) {
    return this.post<unknown>('/api/recipes', body, options);
  }

  patchRecipe(id: string, body: RecipePatchRequest, options?: RecipeRequestOptions) {
    return this.patchRecipeRaw(id, body, options);
  }

  patchRecipeRaw(id: string, body: unknown, options?: RecipeRequestOptions) {
    return this.patch<unknown>(`/api/recipes/${encodeURIComponent(id)}`, body, options);
  }

  replaceRecipe(id: string, body: RecipeReplaceRequest, options?: RecipeRequestOptions) {
    return this.replaceRecipeRaw(id, body, options);
  }

  replaceRecipeRaw(id: string, body: unknown, options?: RecipeRequestOptions) {
    return this.put<unknown>(`/api/recipes/${encodeURIComponent(id)}`, body, options);
  }

  getRecipe(idOrSlug: string, options?: Omit<RequestOptions, 'body'>) {
    return this.get<unknown>(`/api/recipes/${encodeURIComponent(idOrSlug)}`, options);
  }

  getRecipes(query: RecipeListParams) {
    return this.get<unknown>('/api/recipes', { params: { ...query } });
  }

  getRecipeBySlug(slug: string, options?: Omit<RequestOptions, 'body'>) {
    return this.getRecipe(slug, options);
  }

  deleteRecipe(id: string, options?: Omit<RequestOptions, 'body'>) {
    return this.delete(`/api/recipes/${encodeURIComponent(id)}`, options);
  }

  createFood(body: FoodCreateRequest, options?: AuthRequestOptions) {
    return this.post<unknown>('/api/foods', body, options);
  }

  getFoods(query?: FoodListParams, options?: FoodListRequestOptions) {
    const params: Record<string, string | number> = {};
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== null && value !== undefined) params[key] = value;
    }
    return this.get<unknown>('/api/foods', { ...options, params });
  }

  deleteFood(id: string, options?: AuthRequestOptions) {
    return this.delete<unknown>(`/api/foods/${encodeURIComponent(id)}`, options);
  }

  getFood(id: string, options?: AuthRequestOptions) {
    return this.get<unknown>(`/api/foods/${encodeURIComponent(id)}`, options);
  }

  createUnit(body: { name: string; standardQuantity?: number | null; standardUnit?: string | null }, options?: AuthRequestOptions) {
    return this.post<unknown>('/api/units', body, options);
  }

  getUnit(id: string, options?: AuthRequestOptions) {
    return this.get<unknown>(`/api/units/${encodeURIComponent(id)}`, options);
  }

  deleteUnit(id: string, options?: AuthRequestOptions) {
    return this.delete<unknown>(`/api/units/${encodeURIComponent(id)}`, options);
  }

  createShoppingList(body: { name: string }, options?: AuthRequestOptions) {
    return this.post<unknown>('/api/households/shopping/lists', body, options);
  }

  getShoppingList(id: string, options?: AuthRequestOptions) {
    return this.get<unknown>(`/api/households/shopping/lists/${encodeURIComponent(id)}`, options);
  }

  addRecipesToShoppingList(id: string, body: ShoppingListAddRecipeRequest[], options?: AuthRequestOptions) {
    return this.post<unknown>(`/api/households/shopping/lists/${encodeURIComponent(id)}/recipe`, body, options);
  }

  deleteShoppingList(id: string, options?: AuthRequestOptions) {
    return this.delete<unknown>(`/api/households/shopping/lists/${encodeURIComponent(id)}`, options);
  }

  getCurrentUser(options?: AuthRequestOptions) {
    return this.get<MealieUser>('/api/users/self', options);
  }

  getUser(id: string, options?: RecipeRequestOptions) {
    return this.get<unknown>(`/api/admin/users/${encodeURIComponent(id)}`, options);
  }

  deleteUser(id: string, options?: Omit<RequestOptions, 'body'>) {
    return this.delete(`/api/admin/users/${encodeURIComponent(id)}`, options);
  }

  updateUser(user: MealieUser) {
    return this.put<unknown>(`/api/users/${encodeURIComponent(user.id)}`, user);
  }

  updateAdminUser(id: string, body: UserOutInput, options?: AuthRequestOptions) {
    return this.put<unknown>(`/api/admin/users/${encodeURIComponent(id)}`, body, options);
  }

  createUser(body: UserCreateRequest, options?: RecipeRequestOptions) {
    return this.post<unknown>('/api/users/register', body, options);
  }

  postAuthToken(body: AuthTokenRequest, options?: AuthRequestOptions) {
    const form: Record<string, string> = {};
    if (body.username !== undefined) form.username = body.username;
    if (body.password !== undefined) form.password = body.password;
    if (body.remember_me !== undefined) form.remember_me = String(body.remember_me);
    return this.request<unknown>('POST', '/api/auth/token', { ...options, form });
  }

  refreshSession(options?: AuthRequestOptions) {
    return this.post<unknown>('/api/auth/refresh', undefined, options);
  }

  logout(options?: AuthRequestOptions) {
    return this.post<unknown>('/api/auth/logout', undefined, options);
  }

  createApiToken(body: LongLivedTokenCreateRequest, options?: AuthRequestOptions) {
    return this.post<unknown>('/api/users/api-tokens', body, options);
  }

  deleteApiToken(id: number, options?: AuthRequestOptions) {
    return this.delete<unknown>(`/api/users/api-tokens/${encodeURIComponent(id)}`, options);
  }

  createInvitation(body: InvitationCreateRequest, options?: AuthRequestOptions) {
    return this.post<unknown>('/api/households/invitations', body, options);
  }

  async createInviteToken(options?: RecipeRequestOptions): Promise<string> {
    const response = await this.createInvitation({ uses: 1 }, options);
    const body = response.body;
    if (
      typeof body !== 'object' ||
      body === null ||
      !('token' in body) ||
      typeof body.token !== 'string'
    ) {
      throw new Error('Invite token creation did not return a token.');
    }
    return body.token;
  }

  async login(body: { username: string; password: string }): Promise<string> {
    const response = await this.postAuthToken(body);
    if (
      typeof response.body !== 'object' ||
      response.body === null ||
      !('access_token' in response.body) ||
      typeof response.body.access_token !== 'string' ||
      !response.body.access_token
    ) {
      throw new Error('Mealie login did not return a valid access token.');
    }
    return response.body.access_token;
  }
}
