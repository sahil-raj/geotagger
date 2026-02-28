import React, { useMemo, useRef, useState } from 'react';
import html2canvas from 'html2canvas';

const defaultCoords = {
  lat: '13.147862',
  lng: '77.569321'
};

function formatDateTimeISO(localValue) {
  if (!localValue) return '';
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString();
}

function formatDisplayDateTime(localValue) {
  if (!localValue) return '';
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return '';
  const dateFormatter = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
  const timeFormatter = new Intl.DateTimeFormat('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  });
  return `${dateFormatter.format(date)} ${timeFormatter.format(date)} GMT ${formatGMTOffset(
    date
  )}`;
}

function formatGMTOffset(date) {
  const offsetMinutes = -date.getTimezoneOffset();
  const sign = offsetMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(offsetMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const minutes = String(abs % 60).padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
}

function buildShortAddress(address) {
  if (!address) return '';
  const parts = [
    address.suburb || address.neighbourhood || address.village || address.town,
    address.city || address.county || address.state_district,
    address.state,
    address.country
  ].filter(Boolean);
  return parts.join(', ');
}

function App() {
  const [imageFile, setImageFile] = useState(null);
  const [imageUrl, setImageUrl] = useState('');
  const [lat, setLat] = useState(defaultCoords.lat);
  const [lng, setLng] = useState(defaultCoords.lng);
  const [dateTimeLocal, setDateTimeLocal] = useState('');
  const [locationTitle, setLocationTitle] = useState('Singanayakanahalli, Karnataka, India');
  const [shortAddress, setShortAddress] = useState(
    'Yadiyurappa Nagara, Singanayakanahalli, Yelahanka taluku, Bengaluru Urban, Karnataka, India'
  );
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('idle'); // idle | loading | success | error
  const [downloadStatus, setDownloadStatus] = useState('idle'); // idle | loading | done | error

  const cardRef = useRef(null);

  const hasCardData = useMemo(
    () => !!(imageUrl || imageFile || lat || lng || shortAddress || dateTimeLocal),
    [imageUrl, imageFile, lat, lng, shortAddress, dateTimeLocal]
  );

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImageUrl(URL.createObjectURL(file));
  };

  const handleReverseGeocode = async (e) => {
    e.preventDefault();
    if (!lat || !lng) {
      setStatusType('error');
      setStatus('Please enter both latitude and longitude.');
      return;
    }
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) {
      setStatusType('error');
      setStatus('Latitude and longitude must be valid numbers.');
      return;
    }

    setStatusType('loading');
    setStatus('Looking up address from coordinates…');

    try {
      const params = new URLSearchParams({
        format: 'json',
        lat: String(latNum),
        lon: String(lngNum),
        zoom: '17',
        addressdetails: '1'
      });
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?${params.toString()}`, {
        headers: {
          'Accept-Language': 'en',
          'User-Agent': 'geotagger-demo/1.0'
        }
      });
      if (!res.ok) {
        throw new Error(`Reverse geocoding failed (${res.status})`);
      }
      const data = await res.json();
      const address = data.address || {};
      const displayName = data.display_name;

      const title =
        address.village ||
        address.town ||
        address.suburb ||
        address.neighbourhood ||
        address.city ||
        address.county ||
        address.state ||
        displayName ||
        'Pinned location';

      setLocationTitle(title);
      setShortAddress(buildShortAddress(address) || displayName || 'Address unavailable');

      setStatusType('success');
      setStatus('Address fetched successfully from coordinates.');
    } catch (err) {
      console.error(err);
      setStatusType('error');
      setStatus('Could not fetch address. You can still type it manually if needed.');
    }
  };

  const displayDateTime = formatDisplayDateTime(dateTimeLocal);
  const isoDateTime = formatDateTimeISO(dateTimeLocal);

  const mapImageSrc = useMemo(() => {
    if (!lat || !lng) return null;
    const latNum = Number(lat);
    const lngNum = Number(lng);
    if (!Number.isFinite(latNum) || !Number.isFinite(lngNum)) return null;
    const base = 'https://staticmap.openstreetmap.de/staticmap.php';
    const params = new URLSearchParams({
      center: `${latNum},${lngNum}`,
      zoom: '16',
      size: '200x170',
      markers: `${latNum},${lngNum},red-pushpin`
    });
    return `${base}?${params.toString()}`;
  }, [lat, lng]);

  const handleDownloadImage = async () => {
    if (!cardRef.current) return;
    try {
      setDownloadStatus('loading');
      const canvas = await html2canvas(cardRef.current, {
        useCORS: true,
        backgroundColor: '#020617',
        scale: window.devicePixelRatio > 1 ? 2 : 1.5
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const safeTitle = (locationTitle || 'geotag')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
      link.download = `${safeTitle || 'geotag'}.png`;
      link.href = dataUrl;
      link.click();
      setDownloadStatus('done');
      setTimeout(() => setDownloadStatus('idle'), 1500);
    } catch (err) {
      console.error(err);
      setDownloadStatus('error');
      setTimeout(() => setDownloadStatus('idle'), 2000);
    }
  };

  return (
    <div className="app-shell">
      <div className="app-pane">
        <h1 className="app-title">Image geotagger</h1>
        <p className="app-subtitle">
          Upload a photo, add coordinates, and we&apos;ll fetch the address and render a
          geotag-style overlay like your example.
        </p>

        <form className="form-grid" onSubmit={handleReverseGeocode}>
          <div className="field-group">
            <div className="field-label-row">
              <label className="field-label" htmlFor="image">
                Photo
              </label>
              <span className="field-hint">High-resolution works best</span>
            </div>
            <input
              id="image"
              type="file"
              accept="image/*"
              className="field-input"
              onChange={handleImageChange}
            />
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <span className="field-label">Coordinates</span>
              <span className="field-hint">Lat / Long in decimal degrees</span>
            </div>
            <div className="field-row">
              <input
                type="text"
                inputMode="decimal"
                placeholder="Latitude"
                className="field-input-inline"
                value={lat}
                onChange={(e) => setLat(e.target.value)}
              />
              <input
                type="text"
                inputMode="decimal"
                placeholder="Longitude"
                className="field-input-inline"
                value={lng}
                onChange={(e) => setLng(e.target.value)}
              />
            </div>
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label className="field-label" htmlFor="datetime">
                Date &amp; time
              </label>
              <span className="field-hint">This will be printed in the footer</span>
            </div>
            <input
              id="datetime"
              type="datetime-local"
              className="field-input"
              value={dateTimeLocal}
              onChange={(e) => setDateTimeLocal(e.target.value)}
            />
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label className="field-label" htmlFor="locationTitle">
                Location title (optional)
              </label>
              <span className="field-hint">We&apos;ll fill this from reverse geocoding</span>
            </div>
            <input
              id="locationTitle"
              type="text"
              className="field-input"
              value={locationTitle}
              onChange={(e) => setLocationTitle(e.target.value)}
            />
          </div>

          <div className="field-group">
            <div className="field-label-row">
              <label className="field-label" htmlFor="shortAddress">
                Short address (optional)
              </label>
              <span className="field-hint">Editable summary of the place</span>
            </div>
            <textarea
              id="shortAddress"
              className="field-input"
              rows={2}
              value={shortAddress}
              onChange={(e) => setShortAddress(e.target.value)}
              placeholder="We will populate this from the reverse geocode result."
            />
          </div>

          <div className="field-group">
            <button
              type="submit"
              className="primary-button"
              disabled={statusType === 'loading'}
            >
              <span className="button-badge">Fetch address</span>
              <span>{statusType === 'loading' ? 'Fetching…' : 'Use lat / long to geotag'}</span>
            </button>
            {status && (
              <div
                className={`status-text ${
                  statusType === 'error'
                    ? 'status-error'
                    : statusType === 'success'
                    ? 'status-success'
                    : ''
                }`}
              >
                {status}
              </div>
            )}
          </div>
        </form>
      </div>

      <div className="app-pane app-pane--preview">
        <div className="card-shell">
          <div className="card-shell-label">
            <span className="card-shell-label-dot" />
            <span>Live geotag preview</span>
          </div>

          {hasCardData ? (
            <>
              <article
                ref={cardRef}
                className="geotag-card"
                aria-label="Geotagged image preview"
              >
                <div className="geotag-image-wrapper">
                  {imageUrl ? (
                    <img src={imageUrl} alt="Uploaded geotag source" className="geotag-image" />
                  ) : (
                    <div className="geotag-image" />
                  )}

                  <div className="geotag-overlay">
                    <div className="geotag-overlay-left">
                      <div className="geotag-map">
                        {mapImageSrc ? (
                          <img
                            src={mapImageSrc}
                            alt="Map preview"
                            loading="lazy"
                            crossOrigin="anonymous"
                          />
                        ) : null}
                      </div>
                      <div className="geotag-logo">© OpenStreetMap</div>
                    </div>

                    <div className="geotag-overlay-right">
                      <div>
                        <div className="geotag-location-title">
                          {locationTitle || 'Pinned location'}
                        </div>
                        {shortAddress && <div className="geotag-address">{shortAddress}</div>}
                      </div>

                      <div className="geotag-coords">
                        {lat && <span className="geotag-coord-pill">Lat: {lat}</span>}
                        {lng && <span className="geotag-coord-pill">Long: {lng}</span>}
                      </div>

                      <div className="geotag-meta">
                        {displayDateTime
                          ? displayDateTime
                          : isoDateTime || 'Set a date and time to show it here.'}
                      </div>
                    </div>
                  </div>
                </div>
              </article>
              <div style={{ marginTop: 12, display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  disabled={downloadStatus === 'loading'}
                  onClick={handleDownloadImage}
                  className="primary-button"
                >
                  <span className="button-badge">
                    {downloadStatus === 'loading' ? 'Rendering' : 'Export'}
                  </span>
                  <span>
                    {downloadStatus === 'loading'
                      ? 'Preparing PNG…'
                      : downloadStatus === 'done'
                      ? 'Download ready'
                      : 'Download geotag image'}
                  </span>
                </button>
              </div>
            </>
          ) : (
            <div className="placeholder-card">
              <div className="placeholder-title">Your geotag will appear here</div>
              <p className="placeholder-text">
                Upload an image, enter coordinates, and add date &amp; time. We&apos;ll fetch the
                short address and compose an overlay similar to the sample screenshot.
              </p>
              <div className="placeholder-badges">
                <span className="placeholder-badge">Image + Lat / Long</span>
                <span className="placeholder-badge">Reverse geocode to address</span>
                <span className="placeholder-badge">Overlay metadata footer</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default App;

