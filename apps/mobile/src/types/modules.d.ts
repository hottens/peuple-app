// Binary bare-pack output shipped as a Metro asset (apps/mobile/assets/app.bundle).
declare module '*.bundle' {
  const assetId: number
  export default assetId
}

declare module 'b4a' {
  interface B4A {
    toString(buffer: Uint8Array, encoding?: string): string
    from(input: string | ArrayLike<number>, encoding?: string): Uint8Array
  }
  const b4a: B4A
  export default b4a
}

declare module 'bare-rpc' {
  interface IncomingRequest {
    command: number
    data: Uint8Array
    reply(data: Uint8Array | string): void
  }
  interface OutgoingRequest {
    send(data: Uint8Array | string): void
    reply(): Promise<Uint8Array>
  }
  export default class RPC {
    constructor(stream: unknown, onrequest?: (req: IncomingRequest) => void)
    request(command: number): OutgoingRequest
  }
}
