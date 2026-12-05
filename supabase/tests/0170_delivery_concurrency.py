"""Race synthetic admission requests on a disposable local socket."""
import concurrent.futures
import os
from pathlib import Path
import subprocess
import sys
import tempfile

socket = Path(sys.argv[1]).resolve()
if socket.parent != Path(tempfile.gettempdir()).resolve() or not socket.name.startswith('furgo-auth-pg.'):
    raise SystemExit('A disposable Furgo PostgreSQL socket directory is required')
port = '55488'
database = 'furgo_auth_local'
command = ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-h', str(socket), '-p', port, '-d', database]
environment = {key: value for key, value in os.environ.items() if not key.startswith('PG')}


def query(sql):
    return subprocess.run(command + ['-c', sql], env=environment, text=True, capture_output=True, check=True).stdout.strip()


actual = query("""
select current_database() || '|' || current_setting('data_directory') || '|' ||
  (inet_client_addr() is null) || '|' || (current_setting('listen_addresses') = '');
""")
assert actual == f'{database}|{socket}/data|true|true', actual

if query("select count(*) from furgo_registration.deliveries") != '0':
    raise SystemExit('Expected an empty disposable delivery ledger')

try:
    with concurrent.futures.ThreadPoolExecutor(max_workers=18) as workers:
        email = list(workers.map(
            lambda index: query(f"select public.reserve_auth_email('concurrent-{index}',array['guest{index}@example.test'],false)"),
            range(40),
        ))
    assert email.count('t') == 30 and email.count('f') == 10, email
    assert query("select count(*) from furgo_registration.deliveries where channel = 'email'") == '30'

    query("update furgo_registration.settings set policy_version='test',terms_url='https://example.test/t',"
          "privacy_url='https://example.test/p',captcha_site_key='fixture',whatsapp_monthly_budget_minor=9,"
          "whatsapp_max_cost_minor=2,enabled=true")
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as workers:
        whatsapp = list(workers.map(
            lambda index: query(
                f"select furgo_registration.reserve_delivery('whatsapp','race-{index}',array['+601233300{index:02}'],true,"
                f"'00000000-0000-4000-8000-{index:012}')"
            ),
            range(12),
        ))
    assert whatsapp.count('t') == 4 and whatsapp.count('f') == 8, whatsapp
    assert query("select coalesce(sum(cost_minor),0) from furgo_registration.deliveries where channel = 'whatsapp'") == '8'

    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as workers:
        duplicate = list(workers.map(
            lambda _: query("select public.reserve_auth_email('replay-race',array['guest@example.test'],true)"), range(10),
        ))
    assert duplicate.count('t') == 0  # the hour is already exhausted
    query("delete from furgo_registration.deliveries where channel='email'")
    with concurrent.futures.ThreadPoolExecutor(max_workers=10) as workers:
        duplicate = list(workers.map(
            lambda _: query("select public.reserve_auth_email('replay-race',array['guest@example.test'],true)"), range(10),
        ))
    assert duplicate.count('t') == 1 and duplicate.count('f') == 9, duplicate
    print('PASS 40 concurrent email reservations, WhatsApp budget race, webhook replay race')
finally:
    query("delete from furgo_registration.deliveries")
    query("update furgo_registration.settings set enabled=false,whatsapp_monthly_budget_minor=0,whatsapp_max_cost_minor=0")
