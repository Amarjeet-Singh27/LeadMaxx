set -eu
npm run generate
npm run check
npm run lint
npm test
npm run build
npm run e2e
