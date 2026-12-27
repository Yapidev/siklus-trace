"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";

export interface MapMarkerNode {
  id: string;
  name: string;
  unit_type: string;
  city: string;
  lat: number;
  lng: number;
  role: "supplier" | "industry" | "active-industry";
  highlight?: boolean;
  meta?: string;
  submeta?: string;
  href?: string;
  hrefLabel?: string;
}

export interface MapRouteLine {
  id: string;
  from: [number, number];
  to: [number, number];
  variant: "confirmed" | "aggregation" | "candidate";
  label?: string;
}

interface SupplyChainMapProps {
  nodes: MapMarkerNode[];
  routes?: MapRouteLine[];
  heightClass?: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function buildMarkerIcon(node: MapMarkerNode): L.DivIcon {
  const isIndustry =
    node.role === "industry" || node.role === "active-industry";

  if (isIndustry) {
    const bg = node.role === "active-industry" ? "#0f766e" : "#18241d";
    const ring =
      node.role === "active-industry"
        ? "box-shadow:0 0 0 5px rgba(15,118,110,0.22),0 3px 10px rgba(0,0,0,0.28);"
        : "box-shadow:0 2px 8px rgba(0,0,0,0.24);";
    return L.divIcon({
      className: "siklus-map-icon",
      iconSize: [30, 30],
      iconAnchor: [15, 15],
      popupAnchor: [0, -16],
      html: `<div style="width:30px;height:30px;border-radius:9px;background:${bg};border:2.5px solid #ffffff;${ring}display:flex;align-items:center;justify-content:center;color:#ffffff;">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/>
        </svg>
      </div>`,
    });
  }

  const size = node.highlight ? 28 : 22;
  const bg = node.highlight ? "#15803d" : "#16a34a";
  const ring = node.highlight
    ? "box-shadow:0 0 0 5px rgba(21,128,61,0.25),0 3px 10px rgba(21,128,61,0.32);"
    : "box-shadow:0 2px 7px rgba(16,32,22,0.22);";
  return L.divIcon({
    className: "siklus-map-icon",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 2)],
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};border:2.5px solid #ffffff;${ring}display:flex;align-items:center;justify-content:center;color:#ffffff;">
      <svg width="${node.highlight ? 13 : 10}" height="${node.highlight ? 13 : 10}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 22c4.5-2.5 8-6.5 8-12a8 8 0 0 0-16 0c0 5.5 3.5 9.5 8 12Z"/>
      </svg>
    </div>`,
  });
}

function buildPopupHtml(node: MapMarkerNode): string {
  const badgeBg =
    node.role === "supplier" ? "#eaf6ee;color:#14532d" : "#e8f5f3;color:#115e59";
  const metaHtml = node.meta
    ? `<div style="margin-top:6px;font-size:12px;font-weight:600;color:#18241d;">${escapeHtml(node.meta)}</div>`
    : "";
  const submetaHtml = node.submeta
    ? `<div style="margin-top:2px;font-size:11.5px;color:#53645a;">${escapeHtml(node.submeta)}</div>`
    : "";
  const linkHtml = node.href
    ? `<a href="${escapeHtml(node.href)}" style="display:inline-block;margin-top:8px;font-size:12px;font-weight:600;color:#15803d;text-decoration:none;">${escapeHtml(node.hrefLabel ?? "Lihat Detail →")}</a>`
    : "";

  return `<div style="min-width:190px;font-family:var(--font-plus-jakarta),system-ui,sans-serif;line-height:1.4;">
    <span style="display:inline-block;padding:2px 7px;border-radius:999px;font-size:10.5px;font-weight:600;background:${badgeBg};">${escapeHtml(node.unit_type)}</span>
    <div style="margin-top:5px;font-size:13.5px;font-weight:700;color:#18241d;">${escapeHtml(node.name)}</div>
    <div style="font-size:11.5px;color:#53645a;">${escapeHtml(node.city)} · ${node.lat.toFixed(4)}, ${node.lng.toFixed(4)}</div>
    ${metaHtml}
    ${submetaHtml}
    ${linkHtml}
  </div>`;
}

export function SupplyChainMap({
  nodes,
  routes = [],
  heightClass = "h-[320px] sm:h-[360px]",
}: SupplyChainMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [-7.29, 112.76],
      zoom: 12,
      scrollWheelZoom: true,
      touchZoom: true,
      attributionControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 18,
    }).addTo(map);

    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    // Prevent browser page zoom when using Ctrl+scroll or trackpad pinch over the map
    const handleCtrlWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      e.stopPropagation();
      const delta = e.deltaY < 0 ? 1 : -1;
      map.setZoom(map.getZoom() + delta);
    };
    el.addEventListener("wheel", handleCtrlWheel, { passive: false });

    // Leaflet only measures its container on window resize. Re-measure whenever the
    // container changes size (sidebar collapse/expand), or a grey strip is left behind.
    const resizeObserver = new ResizeObserver(() => map.invalidateSize({ pan: false }));
    resizeObserver.observe(el);

    return () => {
      resizeObserver.disconnect();
      el.removeEventListener("wheel", handleCtrlWheel);
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Draw routes beneath markers
    for (const route of routes) {
      const style: L.PolylineOptions =
        route.variant === "aggregation"
          ? { color: "#15803d", weight: 3.5, opacity: 0.92 }
          : route.variant === "confirmed"
            ? { color: "#0f766e", weight: 3, opacity: 0.85 }
            : {
                color: "#53645a",
                weight: 1.8,
                opacity: 0.5,
                dashArray: "5 6",
              };

      const line = L.polyline([route.from, route.to], style).addTo(group);
      if (route.label) {
        line.bindTooltip(escapeHtml(route.label), {
          sticky: false,
          permanent: route.variant === "aggregation",
          direction: "center",
          className:
            route.variant === "aggregation"
              ? "siklus-route-label siklus-route-label-active"
              : "siklus-route-label",
        });
      }
    }

    // Draw markers
    const latLngs: L.LatLngExpression[] = [];
    for (const node of nodes) {
      const pos: [number, number] = [node.lat, node.lng];
      latLngs.push(pos);
      const marker = L.marker(pos, {
        icon: buildMarkerIcon(node),
        zIndexOffset:
          node.role === "active-industry" ? 600 : node.highlight ? 400 : 100,
      }).addTo(group);
      marker.bindPopup(buildPopupHtml(node));
    }

    if (latLngs.length >= 2) {
      map.fitBounds(L.latLngBounds(latLngs), {
        padding: [42, 42],
        maxZoom: 13,
      });
    } else if (latLngs.length === 1) {
      map.setView(latLngs[0], 13);
    }

    // Ensure Leaflet recalculates size cleanly after dynamic mount
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);
    return () => clearTimeout(timer);
  }, [nodes, routes]);

  return (
    <div
      className={`siklus-leaflet-map relative w-full overflow-hidden rounded-[10px] border border-border-subtle ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full z-0" />
    </div>
  );
}
