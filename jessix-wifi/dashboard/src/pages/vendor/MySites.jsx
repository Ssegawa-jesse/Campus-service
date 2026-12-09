import { useApi, Badge, Loading, PageHeader, Empty } from '../../components/ui';

export default function MySites() {
  const { data, error } = useApi('/vendor/sites');
  const portal = `${window.location.origin}/portal/`;
  return (
    <>
      <PageHeader title="My sites" subtitle="Hotspots you own. Mobile Money sales here earn you commission." />
      {!data ? <Loading error={error} /> : data.length === 0 ? <Empty>No sites are linked to your account yet. Ask Jessix WiFi to add your router.</Empty> : (
        <div className="cards">
          {data.map((s) => (
            <div className="card" key={s.id}>
              <div className="card-head">
                <h2>{s.name}</h2>
                <Badge value={s.status} />
              </div>
              <p className="muted">{s.location || 'No location set'}</p>
              <p><strong>{s.online}</strong> customer{s.online === 1 ? '' : 's'} online</p>
              <p className="small muted">Portal link: <span className="mono">{portal}?site={s.code}</span></p>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
