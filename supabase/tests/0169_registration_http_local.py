"""Test registration over real PostgREST on a disposable local database."""
import base64
import hashlib
import hmac
import json
import os
from pathlib import Path
import secrets
import socket
import subprocess
import sys
import tempfile
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

binary = Path(sys.argv[1]).resolve()
db_socket = Path(sys.argv[2]).resolve()
if db_socket.parent != Path(tempfile.gettempdir()).resolve() or not db_socket.name.startswith('furgo-auth-pg.'):
    raise SystemExit('A disposable Furgo PostgreSQL socket directory is required')

environment = {key: value for key, value in os.environ.items() if not key.startswith(('PG', 'PGRST_'))}
database = 'furgo_auth_local'
psql = ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-h', str(db_socket), '-p', '55488', '-d', database]
legacy_user = '00000000-0000-4000-8000-000000001690'
pending_user = '00000000-0000-4000-8000-000000002029'


def query(sql):
    return subprocess.run(psql + ['-c', sql], env=environment, text=True,
                          capture_output=True, check=True).stdout.strip()


fingerprint = query("""
select current_database() || '|' || current_setting('data_directory') || '|' ||
  (inet_client_addr() is null) || '|' || (current_setting('listen_addresses') = '');
""")
assert fingerprint == f'{database}|{db_socket}/data|true|true', fingerprint
query(f"""
-- Match the hosted auth.uid() claim source for this HTTP-only step.
create or replace function auth.uid() returns uuid language sql stable as
  $$ select nullif(auth.jwt()->>'sub','')::uuid $$;
insert into auth.users(id,email,email_confirmed_at) values
  ('{pending_user}','http-fixture@example.test',now());
insert into auth.identities (user_id,provider,identity_data) values ('{pending_user}','email','{{}}');
""")

with socket.socket() as listener:
    listener.bind(('127.0.0.1', 0))
    port = listener.getsockname()[1]

secret = secrets.token_hex(32)


def segment(data):
    return base64.urlsafe_b64encode(data).decode().rstrip('=')


def bearer(user, role, method):
    claims = {'role': role, 'sub': user, 'exp': int(time.time()) + 120, 'amr': [{'method': method}]}
    unsigned = '.'.join([segment(b'{"alg":"HS256","typ":"JWT"}'), segment(json.dumps(claims).encode())])
    return 'Bearer ' + unsigned + '.' + segment(hmac.new(secret.encode(), unsigned.encode(), hashlib.sha256).digest())


def request(path, user=None, payload=None, role='authenticated', method='otp'):
    headers = {'Authorization': bearer(user, role, method)} if user else {}
    body = None
    if payload is not None:
        headers['Content-Type'] = 'application/json'
        body = json.dumps(payload).encode()
    try:
        with urlopen(Request(f'http://127.0.0.1:{port}{path}', data=body, headers=headers), timeout=4) as response:
            return response.status, json.load(response)
    except HTTPError as error:
        return error.code, json.load(error)


settings = {
    'PGRST_DB_URI': 'postgresql://authenticator@/' + database + '?' + urlencode({'host': db_socket, 'port': 55488}),
    'PGRST_DB_SCHEMAS': 'public',
    'PGRST_DB_ANON_ROLE': 'anon',
    'PGRST_SERVER_HOST': '127.0.0.1',
    'PGRST_SERVER_PORT': str(port),
    'PGRST_JWT_SECRET': secret,
}
with (db_socket/'postgrest.log').open('w') as log:
    server = subprocess.Popen([str(binary)], env={**environment, **settings}, stdout=log, stderr=log)
    try:
        for _ in range(50):
            if server.poll() is not None:
                raise RuntimeError('PostgREST startup failed. See postgrest.log.')
            try:
                status, data = request('/rpc/registration_settings')
                if status == 200:
                    assert data['enabled'] is False
                    break
            except URLError:
                pass
            time.sleep(0.1)
        else:
            raise RuntimeError('PostgREST did not become ready. See postgrest.log.')

        assert request('/rpc/registration_state', pending_user)[1]['stage'] == 'details'
        for path in ('/profiles?select=id', '/pet_profiles?select=id', '/rpc/seller_portal_has_access'):
            status, data = request(path, pending_user)
            assert (status, data.get('code')) == (403, 'PT403'), (path, status, data)
        status, data = request('/profiles', pending_user, {'id': pending_user, 'display_name': 'HTTP fixture'})
        assert (status, data.get('code')) == (403, 'PT403'), (status, data)

        assert request('/rpc/registration_state', legacy_user, method='oauth') == (200, {'stage': 'mailbox_required'})
        for path in ('/profiles?select=id', '/rpc/seller_portal_has_access'):
            status, data = request(path, legacy_user, method='oauth')
            assert (status, data.get('code')) == (403, 'PT403'), (path, status, data)
        profile_status, profiles = request('/profiles?select=id&id=eq.' + legacy_user, legacy_user)
        assert profile_status == 200 and profiles == [{'id': legacy_user}], (profile_status, profiles)
        state_status, state = request('/rpc/registration_state', legacy_user)
        assert state_status == 200 and state['stage'] == 'complete' and state['phoneVerified'] is False, state
        status, data = request('/rpc/reserve_auth_email', legacy_user, {
            'hook_id': 'http-fixture-should-never-reserve',
            'recipients': ['http-fixture@example.test'], 'verification': True, 'actor': legacy_user, 'action_name': 'recovery',
        })
        assert status in (403,404), (status, data)
        quota_payload = {
            'hook_id': 'http-fixture-reservation',
            'recipients': ['http-fixture@example.test'], 'verification': True, 'actor': legacy_user, 'action_name': 'recovery',
        }
        assert request('/rpc/reserve_auth_email', legacy_user, quota_payload, role='service_role') == (200, True)
        assert request('/rpc/reserve_auth_email', legacy_user, quota_payload, role='service_role') == (200, False)
        director_status, data = request('/rpc/auth_messaging_overview', legacy_user)
        assert (director_status, data.get('code')) == (403, 'PT403'), (director_status, data)
        print('PASS real PostgREST HTTP: public settings, pending and untrusted OAuth denied, legacy email access, service-only quota')
    finally:
        server.terminate()
        server.wait(timeout=10)
