export default function Loader({ label = 'Loading FULLNESS LABS RECORDS...' }) {
  return (
    <div className="loader-wrap">
      <div className="loader-logo-ring">
        <div className="spinner" />
        <img src="/logo.png" alt="FULLNESS LABS RECORDS" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
      </div>
      <span style={{ fontSize: '0.88rem' }}>{label}</span>
    </div>
  );
}
