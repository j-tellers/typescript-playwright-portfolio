import type { UserCreateRequest } from '../api/schemas/authentication';
import type { TrackedMealieHttpClient } from '../api/clients/tracked-mealie-api-client';

// Mealie only accepts registration with a valid invite token, so setup code uses this helper.
// Tests that exercise registration itself call createInviteToken and createUser directly.
export async function createRegisteredUser(
  mealieApi: TrackedMealieHttpClient,
  user: Omit<UserCreateRequest, 'groupToken'>,
): Promise<{ id: string }> {
  const groupToken = await mealieApi.createInviteToken();
  const response = await mealieApi.createUser({ ...user, groupToken });
  return { id: (response.body as { id: string }).id };
}
