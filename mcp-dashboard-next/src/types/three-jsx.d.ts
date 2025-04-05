import { ReactThreeFiber } from "@react-three/fiber";

declare global {
	namespace JSX {
		interface IntrinsicElements {
			group: ReactThreeFiber.Object3DNode<THREE.Group, typeof THREE.Group>;
			mesh: ReactThreeFiber.Object3DNode<THREE.Mesh, typeof THREE.Mesh>;
			sphereGeometry: ReactThreeFiber.BufferGeometryNode<
				THREE.SphereGeometry,
				typeof THREE.SphereGeometry
			>;
			meshStandardMaterial: ReactThreeFiber.MaterialNode<
				THREE.MeshStandardMaterial,
				typeof THREE.MeshStandardMaterial
			>;
			meshBasicMaterial: ReactThreeFiber.MaterialNode<
				THREE.MeshBasicMaterial,
				typeof THREE.MeshBasicMaterial
			>;
			ambientLight: ReactThreeFiber.LightNode<
				THREE.AmbientLight,
				typeof THREE.AmbientLight
			>;
			pointLight: ReactThreeFiber.LightNode<
				THREE.PointLight,
				typeof THREE.PointLight
			>;
			gridHelper: ReactThreeFiber.Object3DNode<
				THREE.GridHelper,
				typeof THREE.GridHelper
			>;
		}
	}
}

declare module "@react-three/drei" {
	export interface LineProps {
		ref?: React.Ref<unknown>;
	}
}
