// Never send integration tests to external business systems.
process.env.CRM_MODE='simulation'
process.env.LLM_API_KEY=''
if (!process.env.DATABASE_URL?.includes('schema=qa_')) throw Error('Use npm test for an isolated test schema')
