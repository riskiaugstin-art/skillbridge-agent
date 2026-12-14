import "dotenv/config";

function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL belum diatur di file .env");
  }
  return url;
}

export default {
  schema: "prisma/schema.prisma",
  datasource: {
    url: getDatabaseUrl(),
  },
};