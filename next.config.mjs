/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Addresses from the previous version of the app.
  async redirects() {
    const to = (source, destination) => ({ source, destination, permanent: false });
    return [
      to("/dashboard", "/"),
      to("/calculator", "/"),
      to("/portfolio", "/money"),
      to("/goals", "/money"),
      to("/income", "/money"),
      to("/monte-carlo", "/lab"),
      to("/scenarios", "/lab"),
      to("/fire", "/lab"),
    ];
  },
};

export default nextConfig;
