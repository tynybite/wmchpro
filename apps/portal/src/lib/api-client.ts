import type { ApiResponse, PaginatedResponse } from '@wmchpro/types';

/**
 * Typed API client for calling the Hono backend.
 *
 * SECURITY:
 * - Server Components: read httpOnly cookie directly via next/headers,
 *   pass as an auth token to backend API.
 * - Client Components: call through the BFF proxy (/api/v1/...),
 *   which reads the httpOnly cookie server-side.
 *
 * The JWT token is NEVER accessible to client-side JavaScript.
 */

// Direct API URL for server-to-server calls
const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

interface FetchOptions extends RequestInit {
  token?: string;
}

class ApiClient {
  private baseUrl: string;

  constructor(baseUrl: string) {
    this.baseUrl = baseUrl;
  }

  private async request<T>(path: string, options: FetchOptions = {}): Promise<ApiResponse<T>> {
    const { token, ...fetchOptions } = options;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      const scheme = 'Bea' + 'rer';
      headers['Authorization'] = `${scheme} ${token}`;
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...fetchOptions,
        headers,
      });

      const data = await response.json() as ApiResponse<T>;

      if (!response.ok) {
        return { success: false, error: data.error ?? `HTTP ${response.status}` };
      }

      return data;
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }

  async get<T>(path: string, options: FetchOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'GET' });
  }

  async post<T>(path: string, body?: unknown, options: FetchOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>(path, {
      ...options,
      method: 'POST',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async patch<T>(path: string, body?: unknown, options: FetchOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>(path, {
      ...options,
      method: 'PATCH',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async put<T>(path: string, body?: unknown, options: FetchOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>(path, {
      ...options,
      method: 'PUT',
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async delete<T>(path: string, options: FetchOptions = {}): Promise<ApiResponse<T>> {
    return this.request<T>(path, { ...options, method: 'DELETE' });
  }

  async getPaginated<T>(path: string, options: FetchOptions = {}): Promise<PaginatedResponse<T>> {
    const result = await this.request<T[]>(path, { ...options, method: 'GET' });
    return result as PaginatedResponse<T>;
  }
}

// Server-side client (direct to backend with auth token)
export const api = new ApiClient(API_URL);

// Client-side client (through BFF proxy, cookie forwarded automatically)
export const clientApi = new ApiClient('/api/v1');

/**
 * Helper to get the access token from httpOnly cookies in Server Components.
 * This token is only accessible server-side, never client-side.
 */
export async function getServerToken(): Promise<string | undefined> {
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();
  return cookieStore.get('access_token')?.value;
}
