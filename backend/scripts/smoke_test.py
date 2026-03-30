from fastapi.testclient import TestClient
from app.main import app
client = TestClient(app)

def test_smoke_flow():
    import uuid
    email = f"user_{uuid.uuid4().hex}@example.com"
    password = 'Passw0rd!123'
    r = client.post('/api/auth/register', json={'email': email, 'password': password})
    assert r.status_code == 200, r.text
    token = r.json()['access_token']
    headers = {'Authorization': f'Bearer {token}'}
    assert client.post('/api/passwords/generate', headers=headers).status_code == 200
    r = client.post('/api/notes', headers=headers, json={'title': 'n1', 'content': 'hello', 'tags': ['work']})
    assert r.status_code == 200
    note_id = r.json()['id']
    assert client.put(f'/api/notes/{note_id}', headers=headers, json={'title': 'n1-updated', 'content': 'hello2', 'tags': ['work', 'mvp']}).status_code == 200
    assert client.post('/api/todos', headers=headers, json={'title': 'todo1', 'description': 'do it', 'is_done': False}).status_code == 200
    r = client.get('/api/sync/pull', headers=headers)
    assert r.status_code == 200
    assert 'notes' in r.json()
