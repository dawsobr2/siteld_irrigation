import { useState, useEffect } from 'react';
import { MapPin, ExternalLink } from 'lucide-react';
import { getGoogleMapsApiKey } from '../lib/googleMaps';

interface MiniMapPreviewProps {
  latitude: number;
  longitude: number;
  height?: number;
  zoom?: number;
}

export function MiniMapPreview({ latitude, longitude, height = 128, zoom = 15 }: MiniMapPreviewProps) {
  const [apiKey, setApiKey] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    getGoogleMapsApiKey().then((key) => {
      setApiKey(key);
      setLoaded(true);
    });
  }, []);

  if (!loaded) {
    return (
      <div
        className="w-full rounded-lg bg-gray-100 border border-gray-300 flex items-center justify-center text-gray-400 text-xs"
        style={{ height }}
      >
        Loading...
      </div>
    );
  }

  if (!apiKey) {
    return (
      <div
        className="w-full rounded-lg bg-gray-100 border border-gray-200 flex items-center justify-center text-gray-400 text-xs"
        style={{ height }}
      >
        Map preview unavailable
      </div>
    );
  }

  const src = `https://maps.googleapis.com/maps/api/staticmap?center=${latitude},${longitude}&zoom=${zoom}&size=400x${height}&maptype=hybrid&markers=color:red|${latitude},${longitude}&key=${apiKey}`;

  return (
    <div>
      <div
        className="relative w-full rounded-lg overflow-hidden border border-gray-300 bg-gray-100"
        style={{ height }}
      >
        <img
          src={src}
          alt="Location map"
          className="w-full h-full object-cover"
        />
      </div>
      <a
        href={`https://www.google.com/maps?q=${latitude},${longitude}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 mt-1"
      >
        <ExternalLink size={10} />
        View in Google Maps
      </a>
    </div>
  );
}
