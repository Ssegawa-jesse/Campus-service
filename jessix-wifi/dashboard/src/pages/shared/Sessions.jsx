import { useEffect } from 'react';
import { api } from '../../api';
import { useApi, dateTime, bytes, Loading, PageHeader, Empty } from '../../components/ui';

function since(seconds) {
  const s = Number(seconds || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}h ${m}m` : `${m}m`;
}

export default function Sessions({ role }) {
  const isAdmin = role === 'admin';
  const { data, error, reload } = useApi(`/${role}/sessions`);

  useEffect(() => {
    const t = setInterval(reload, 30000);
    return () => clearInterval(t);
  }, [reload]);

  const kick = async (s) => {
    if (!confirm(`Disconnect ${s.username} now? They can log in again while their code is valid.`)) return;
    try { await api(`/admin/sessions/${s.id}/disconnect`, { method: 'POST' }); setTimeout(reload, 1500); } catch (e) { alert(e.message); }
  };

  return (
    <>
      <PageHeader title="Online now" subtitle="Live sessions reported by the routers to FreeRADIUS (refreshes every 30 seconds)">
        <button className="btn ghost" onClick={reload}>Refresh</button>
      </PageHeader>
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>Nobody is online right now.</Empty> : (
        <div className="card table-card">
          <table className="table">
            <thead>
              <tr><th>Access code</th><th>Package</th><th>Site</th><th>Device</th><th>IP</th><th>Connected</th><th>Online for</th><th className="num">Download</th><th className="num">Upload</th><th>Expires</th>{isAdmin && <th></th>}</tr>
            </thead>
            <tbody>
              {data.map((s) => (
                <tr key={s.id}>
                  <td className="mono strong">{s.username}</td>
                  <td>{s.package_name || '—'}</td>
                  <td>{s.site_name || s.nas_ip}</td>
                  <td className="mono small">{s.mac_address || '—'}</td>
                  <td className="mono small">{s.ip_address || '—'}</td>
                  <td className="nowrap">{dateTime(s.started_at)}</td>
                  <td>{since(s.session_seconds)}</td>
                  <td className="num">{bytes(s.bytes_out)}</td>
                  <td className="num">{bytes(s.bytes_in)}</td>
                  <td className="nowrap">{dateTime(s.expires_at)}</td>
                  {isAdmin && <td><button className="link-btn danger" onClick={() => kick(s)}>Disconnect</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
