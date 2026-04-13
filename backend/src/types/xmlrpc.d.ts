/**
 * Type declarations for the xmlrpc package.
 * 
 * The xmlrpc npm package does not include TypeScript definitions.
 * This declaration file provides the minimal types needed
 * to use the package without introducing 'any' types.
 */

declare module 'xmlrpc' {
  interface XmlRpcClient {
    methodCall(
      method: string,
      params: unknown[],
      callback: (error: Error | null, value: unknown) => void,
    ): void;
  }

  interface ClientOptions {
    host: string;
    port: number;
    path: string;
  }

  export function createClient(options: ClientOptions): XmlRpcClient;
  export function createSecureClient(options: ClientOptions): XmlRpcClient;
}
