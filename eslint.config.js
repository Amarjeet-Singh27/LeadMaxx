import ts from 'typescript-eslint'
export default ts.config({ignores:['**/dist/**','**/node_modules/**']},...ts.configs.recommended,{rules:{'@typescript-eslint/no-explicit-any':'warn','@typescript-eslint/no-unused-vars':['error',{argsIgnorePattern:'^_'}]}})
