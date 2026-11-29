import type { UserCreateRequest } from '../../api/schemas/authentication';

export type DuplicateUserErrorCase = {
  name: string;
  existingUser: UserCreateRequest;
  duplicateUser: UserCreateRequest;
  expectedStatus: number;
  expectedContentType: string;
  expectedMessage: string;
};

// Each case needs its own existing user so the cases do not collide with each other.
function buildExistingUser(suffix: string): UserCreateRequest {
  return {
    group: 'test-group',
    household: 'test-household',
    groupToken: '',
    email: `test-${suffix}@example.com`,
    username: `testuser-${suffix}`,
    fullName: 'Test User',
    password: 'password123',
    passwordConfirm: 'password123',
    advanced: false,
    private: false,
    seedData: false,
    locale: 'en-US',
  };
}

const usernameCaseUser = buildExistingUser('username');
const emailCaseUser = buildExistingUser('email');

// Each duplicate differs from its existing user only in the field being tested.
export const duplicateUserErrorCases: DuplicateUserErrorCase[] = [
  {
    name: 'duplicate username',
    existingUser: usernameCaseUser,
    duplicateUser: { ...usernameCaseUser, email: 'test-username-other@example.com' },
    expectedStatus: 409,
    expectedContentType: 'application/json',
    expectedMessage: 'This username is already taken',
  },
  {
    name: 'duplicate email',
    existingUser: emailCaseUser,
    duplicateUser: { ...emailCaseUser, username: 'testuser-email-other' },
    expectedStatus: 409,
    expectedContentType: 'application/json',
    expectedMessage: 'This email is already in use',
  },
];
