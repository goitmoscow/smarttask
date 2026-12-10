export DATABASE_URL="$(node --input-type=module -e '
  const { POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB } = process.env;
  const escape = encodeURIComponent;
  process.stdout.write(`postgresql://${escape(POSTGRES_USER)}:${escape(POSTGRES_PASSWORD)}@db:5432/${escape(POSTGRES_DB)}`);
')"
