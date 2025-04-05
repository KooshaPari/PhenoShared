/** @type {import('next').NextConfig} */
const nextConfig = {
	eslint: {
		// Warning: This allows production builds to successfully complete even if
		// your project has ESLint errors.
		ignoreDuringBuilds: true,
	},
	typescript: {
		// !! WARN !!
		// Dangerously allow production builds to successfully complete even if
		// your project has type errors.
		// !! WARN !!
		ignoreBuildErrors: true,
	},
	// Add support for Socket.IO client
	webpack: (config) => {
		config.externals = [
			...(config.externals || []),
			{ "socket.io-client": "io" },
		];
		return config;
	},
};

module.exports = nextConfig;
