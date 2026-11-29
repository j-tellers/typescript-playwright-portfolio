export type UserCreateRequest = {
  group: string;
  household: string;
  groupToken: string;
  email: string;
  username: string;
  fullName: string;
  password: string;
  passwordConfirm: string;
  advanced: boolean;
  private: boolean;
  seedData: boolean;
  locale: string;
};