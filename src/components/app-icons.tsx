import type { ReactNode } from "react";

type IconProps = { className?: string };

function Svg({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      width="28"
      height="28"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export function SellIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="6" y="4" width="12" height="16" rx="2" />
      <path d="M9 9h6M9 13h6M9 17h3" />
    </Svg>
  );
}

export function MegaphoneIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10v4h3l7 4V6L7 10H4Z" />
      <path d="M14 9.5c1.6.8 1.6 4.2 0 5" />
      <path d="M7 14v4" />
    </Svg>
  );
}

export function TruckIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 7h11v10H3z" />
      <path d="M14 10h4l3 3v4h-7" />
      <circle cx="7" cy="18" r="1.6" />
      <circle cx="17" cy="18" r="1.6" />
    </Svg>
  );
}

export function BellIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M6 16h12l-1.2-2.2V10a4.8 4.8 0 0 0-9.6 0v3.8L6 16Z" />
      <path d="M10 16a2 2 0 0 0 4 0" />
    </Svg>
  );
}

export function CameraIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8h3l1.5-2h7L17 8h3v11H4V8Z" />
      <circle cx="12" cy="13.5" r="3.2" />
    </Svg>
  );
}

export function MoreIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="6" cy="12" r="1.4" />
      <circle cx="12" cy="12" r="1.4" />
      <circle cx="18" cy="12" r="1.4" />
    </Svg>
  );
}

export function SearchIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="11" cy="11" r="6" />
      <path d="m20 20-3.5-3.5" />
    </Svg>
  );
}

export function HomeIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10.5 12 4l8 6.5" />
      <path d="M6.5 9.5V20h11V9.5" />
    </Svg>
  );
}

export function TodayIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 3v2M12 19v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M3 12h2M19 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </Svg>
  );
}

export function MoneyIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="3" y="6" width="18" height="12" rx="2" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M7 12h.01M17 12h.01" />
    </Svg>
  );
}

export function CustomersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="9" cy="8" r="3" />
      <path d="M3.5 19c.6-3 2.7-4.5 5.5-4.5S14 16 14.5 19" />
      <circle cx="17" cy="9" r="2.2" />
      <path d="M16 14.6c2 .3 3.5 1.6 4 4.4" />
    </Svg>
  );
}

export function StockIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 8.5 12 4l8 4.5-8 4.5L4 8.5Z" />
      <path d="M4 8.5V16l8 4.5 8-4.5V8.5" />
      <path d="M12 13v7.5" />
    </Svg>
  );
}

export function OrdersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M7 7h13l-1.4 8.2a2 2 0 0 1-2 1.6H9.2a2 2 0 0 1-2-1.7L6 4H3" />
      <circle cx="10" cy="20" r="1.2" />
      <circle cx="17" cy="20" r="1.2" />
    </Svg>
  );
}

export function TalkIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M6 11a6 6 0 0 0 12 0M12 17v3M9 20h6" />
    </Svg>
  );
}

export function ApprovalsIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="12" cy="12" r="8" />
      <path d="m8.5 12.2 2.3 2.3 4.7-5" />
    </Svg>
  );
}

export function ShopIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 10h16l-1.2-5H5.2L4 10Z" />
      <path d="M5 10v9h14v-9" />
      <path d="M10 19v-5h4v5" />
    </Svg>
  );
}

export function RidersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <circle cx="6.5" cy="16.5" r="2.5" />
      <circle cx="17.5" cy="16.5" r="2.5" />
      <path d="M9 16.5h5.2l1.6-5.2H12L10.2 8H7" />
      <path d="M14.3 11.3 16 8h3" />
    </Svg>
  );
}

export function SuppliersIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M3 20V9l6-4 6 4v11" />
      <path d="M15 20V11l6 3v6" />
      <path d="M8 20v-5h3v5" />
    </Svg>
  );
}

export function SuppliesIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M4 7h16v4H4z" />
      <path d="M6 11v8h12v-8" />
      <path d="M10 15h4" />
    </Svg>
  );
}

export function PlansIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </Svg>
  );
}

export function BackIcon(props: IconProps) {
  return (
    <Svg {...props}>
      <path d="M15 5 8 12l7 7" />
    </Svg>
  );
}

const ICONS: Record<string, (props: IconProps) => ReactNode> = {
  today: TodayIcon,
  sell: SellIcon,
  money: MoneyIcon,
  payments: MoneyIcon,
  customers: CustomersIcon,
  inventory: StockIcon,
  orders: OrdersIcon,
  "ai-team": TalkIcon,
  approvals: ApprovalsIcon,
  storefront: ShopIcon,
  riders: RidersIcon,
  suppliers: SuppliersIcon,
  supplies: SuppliesIcon,
  plans: PlansIcon,
  home: HomeIcon,
  megaphone: MegaphoneIcon,
  truck: TruckIcon,
};

export function AppGlyph({ id, className }: { id: string; className?: string }) {
  const Icon = ICONS[id] ?? HomeIcon;
  return <Icon className={className} />;
}
