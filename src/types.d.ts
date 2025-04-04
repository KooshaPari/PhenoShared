// Declare modules without type definitions
declare module '@react-three/fiber';
declare module '@react-three/drei';
declare module 'three';
declare module 'next/server';
declare module '@/components/ui/tabs';
declare module '@/components/ui/card';

// Allow .tsx files to be imported without extensions
declare module '*.tsx' {
  const content: any;
  export default content;
}

// Socket.io types
declare module 'socket.io-client' {
  import { Manager, Socket as OriginalSocket } from 'socket.io-client';
  export { Manager };
  export type Socket = OriginalSocket;
  const io: {
    (uri: string, opts?: any): OriginalSocket;
    Manager: typeof Manager;
  };
  export default io;
}

// JSX Three.js intrinsic elements
declare namespace JSX {
  interface IntrinsicElements {
    group: any;
    mesh: any;
    sphereGeometry: any;
    meshStandardMaterial: any;
    meshBasicMaterial: any;
    ambientLight: any;
    pointLight: any;
    gridHelper: any;
    orbitControls: any;
    line: any;
    text: any;
    html: any;
  }
}
