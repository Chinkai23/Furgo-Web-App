"""Race the new service-only Email reservation boundary on the disposable socket."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import subprocess
import sys
import tempfile
from uuid import uuid4

socket = Path(sys.argv[1]).resolve()
if socket.parent != Path(tempfile.gettempdir()).resolve() or not socket.name.startswith('furgo-auth-pg.'):
    raise SystemExit('Disposable local PostgreSQL required')
psql = ['psql', '-XqAt', '-v', 'ON_ERROR_STOP=1', '-h', str(socket), '-p', '55488', '-d', 'furgo_auth_local']


def sql(statement):
    return subprocess.check_output(psql + ['-c', statement], text=True).strip()


assert sql("""select current_database()='furgo_auth_local' and inet_client_addr() is null
and current_setting('listen_addresses')=''""") == 't'


def reserve(number):
    return sql(f"""set role service_role;
        select public.reserve_auth_email('new-concurrent-{number}',array['race-{number}@example.test'],false,
        '{uuid4()}','password_changed')""") == 't'


with ThreadPoolExecutor(max_workers=12) as pool:
    admitted = sum(pool.map(reserve, range(40)))
assert admitted == 30, admitted
assert sql("select count(*) from furgo_registration.deliveries where event_id like 'new-concurrent-%'") == '30'
# Cleanup is scoped to the disposable test database after all workers finish.
sql("truncate furgo_registration.deliveries,furgo_registration.delivery_days,furgo_registration.delivery_blocks")
print('PASS 40 concurrent reservations enforce the new 30-send global bound without over-admission')
