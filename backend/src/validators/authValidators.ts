export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(email: string): boolean {
  return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
}

export function validatePassword(password: string, minLength = 6): boolean {
  return typeof password === 'string' && password.trim().length >= minLength;
}

export function validateName(name: string): boolean {
  return typeof name === 'string' && name.trim().length >= 2;
}
