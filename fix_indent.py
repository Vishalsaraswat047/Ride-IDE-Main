with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'rb') as f:
    content = f.read()

# Fix: add blank line between closing ''' and next method
content = content.replace(b'"""\n\n    async def _generate_with_model', b'"""\n\n    async def _generate_with_model')

with open(r'C:\Users\Visha\ride\model\benchmark_runner.py', 'wb') as f:
    f.write(content)

print('Fixed')