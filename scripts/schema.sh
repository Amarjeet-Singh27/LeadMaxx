set -e
schema=backend/prisma/schema.prisma
prisma format --schema "$schema"
prisma generate --schema "$schema"
prisma migrate diff --from-empty --to-schema-datamodel "$schema" --script > backend/prisma/migrations/001_init/migration.sql
prisma migrate deploy --schema "$schema"
tsx backend/prisma/seed.ts
