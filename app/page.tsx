"use client";

import { VenueData } from "@/types/venue";
import { Suspense, useEffect, useState } from "react";
import SeatMap from "@/components/SeatMap";
import { ToastProvider } from "@/components/ToastProvider";

async function getVenueData(): Promise<VenueData> {
  const response = await fetch("/venue.json");
  if (!response.ok) {
    throw new Error(
      "Could not load venue map data. Check if 'public/venue.json' exists."
    );
  }
  const data: VenueData = await response.json();
  console.log("Loaded venue data from:", data);
  return data;
}

export default function HomePage() {
  const [venueData, setVenueData] = useState<VenueData | null>(null);
  useEffect(() => {
    const fetchData = async () => {
      const data = await getVenueData();
      setVenueData(data);
    };
    fetchData();
  }, []);

  return (
    <main className="container mx-auto p-4">
      {!venueData ? (
        <div>Loading venue data...</div>
      ) : (
        <div>
          <h1 className="text-3xl font-bold mb-4">
            Interactive Seating Map: {venueData.name}
          </h1>

          <div className="flex flex-col md:flex-row gap-4">
            <ToastProvider>
            <div className="flex-grow min-h-[500px]">
              <Suspense fallback={<p>Loading map interaction...</p>}>
                  <SeatMap venueData={venueData} />
              </Suspense>
            </div>
            </ToastProvider>
          </div>
        </div>
      )}
    </main>
  );
}
