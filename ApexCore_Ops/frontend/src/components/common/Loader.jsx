export default function Loader({ label = 'Loading Records Ops...' }) {
  return (
    <div className="loader-wrap">
      <div className="spinner" />
      <span style={{ fontSize: '0.88rem' }}>{label}</span>
    </div>
  );
}
