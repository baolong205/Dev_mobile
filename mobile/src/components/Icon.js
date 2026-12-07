import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../constants/theme';
import Activity from 'lucide-react-native/icons/activity';
import ArrowRight from 'lucide-react-native/icons/arrow-right';
import Bell from 'lucide-react-native/icons/bell';
import Box from 'lucide-react-native/icons/box';
import ChartColumn from 'lucide-react-native/icons/chart-column';
import Check from 'lucide-react-native/icons/check';
import ChevronLeft from 'lucide-react-native/icons/chevron-left';
import ChevronRight from 'lucide-react-native/icons/chevron-right';
import CircleCheck from 'lucide-react-native/icons/circle-check';
import Clock from 'lucide-react-native/icons/clock';
import CloudOff from 'lucide-react-native/icons/cloud-off';
import Cpu from 'lucide-react-native/icons/cpu';
import Database from 'lucide-react-native/icons/database';
import Droplet from 'lucide-react-native/icons/droplet';
import Footprints from 'lucide-react-native/icons/footprints';
import House from 'lucide-react-native/icons/house';
import Inbox from 'lucide-react-native/icons/inbox';
import Layers from 'lucide-react-native/icons/layers';
import Lightbulb from 'lucide-react-native/icons/lightbulb';
import LogIn from 'lucide-react-native/icons/log-in';
import LogOut from 'lucide-react-native/icons/log-out';
import Menu from 'lucide-react-native/icons/menu';
import Package from 'lucide-react-native/icons/package';
import Search from 'lucide-react-native/icons/search';
import Plus from 'lucide-react-native/icons/plus';
import Pencil from 'lucide-react-native/icons/pencil';
import ArrowDownToLine from 'lucide-react-native/icons/arrow-down-to-line';
import ArrowUpFromLine from 'lucide-react-native/icons/arrow-up-from-line';
import Palette from 'lucide-react-native/icons/palette';
import Languages from 'lucide-react-native/icons/languages';
import User from 'lucide-react-native/icons/user';
import Network from 'lucide-react-native/icons/network';
import RefreshCw from 'lucide-react-native/icons/refresh-cw';
import Server from 'lucide-react-native/icons/server';
import Settings from 'lucide-react-native/icons/settings';
import SlidersHorizontal from 'lucide-react-native/icons/sliders-horizontal';
import Sparkles from 'lucide-react-native/icons/sparkles';
import Store from 'lucide-react-native/icons/store';
import Thermometer from 'lucide-react-native/icons/thermometer';
import Trash2 from 'lucide-react-native/icons/trash-2';
import TriangleAlert from 'lucide-react-native/icons/triangle-alert';
import Wifi from 'lucide-react-native/icons/wifi';
import X from 'lucide-react-native/icons/x';

// The app names icons the Ionicons way ('bulb', 'bulb-outline'); each maps to a Lucide icon.
const LUCIDE = {
  albums: Database, 'arrow-forward': ArrowRight, 'bar-chart': ChartColumn, bulb: Lightbulb,
  checkmark: Check, 'checkmark-circle': CircleCheck, 'chevron-back': ChevronLeft, 'chevron-forward': ChevronRight,
  close: X, 'cloud-offline': CloudOff, cube: Box, 'file-tray': Inbox, 'git-network': Network,
  'hardware-chip': Cpu, home: House, layers: Layers, 'log-in': LogIn, 'log-out': LogOut,
  menu: Menu, package: Package, search: Search, add: Plus, create: Pencil, 'stock-in': ArrowDownToLine, 'stock-out': ArrowUpFromLine, palette: Palette, language: Languages, person: User,
  notifications: Bell, options: SlidersHorizontal, pulse: Activity, refresh: RefreshCw, server: Server,
  settings: Settings, sparkles: Sparkles, 'stats-chart': ChartColumn, storefront: Store, thermometer: Thermometer,
  time: Clock, trash: Trash2, walk: Footprints, warning: TriangleAlert, water: Droplet, wifi: Wifi,
};

// Closed shapes that get a soft tint inside when the filled (non "-outline") name is asked for.
const TINTABLE = new Set(['package', 'bulb', 'checkmark-circle', 'cube', 'home', 'notifications', 'thermometer', 'walk', 'warning', 'water']);

const tint = (color, alpha) => {
  const hex = /^#([0-9a-f]{6})$/i.exec(color || '');
  return hex ? `#${hex[1]}${Math.round(alpha * 255).toString(16).padStart(2, '0')}` : null;
};

export const lucideFor = name => LUCIDE[String(name).replace(/-(outline|sharp)$/, '')] || null;

export default function Icon({ name, size = 20, color = colors.text, style, strokeWidth }) {
  const base = String(name).replace(/-(outline|sharp)$/, '');
  const Glyph = LUCIDE[base];
  if (!Glyph) return <Ionicons name={name} size={size} color={color} style={style} />;
  const filled = !/-(outline|sharp)$/.test(name) && TINTABLE.has(base);
  const fill = filled ? tint(color, 0.22) : null;
  const width = strokeWidth ?? (size >= 60 ? 1.5 : size >= 28 ? 1.75 : 2);
  return (
    <Glyph size={size} color={color} strokeWidth={width} style={style}
      {...(filled ? (fill ? { fill } : { fill: color, fillOpacity: 0.22 }) : null)}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
  );
}
