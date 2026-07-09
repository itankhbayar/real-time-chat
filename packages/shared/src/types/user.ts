/**
 * Public user shape — never includes password or token material.
 */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  avatar: string | null;
  createdAt: string;
  updatedAt: string;
}
