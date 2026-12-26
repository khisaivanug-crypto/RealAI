import Link from "next/link";
import type { ReactNode } from "react";
import { signOutAction } from "@/app/auth/actions";
import {
  AppGlyph,
  BackIcon,
  BellIcon,
  CameraIcon,
  HomeIcon,
  MoreIcon,
  OrdersIcon,
  SearchIcon,
  TalkIcon,
} from "@/components/app-icons";
import { firstNameFrom, navItemById, SIDEBAR_ITEMS } from "@/lib/copy/plain";
import { loadLauncherBadges } from "@/lib/dashboard/launcher-badges";
import { AfricaOutline } from "@/components/africa-outline";
import { LanguageGlobe } from "@/components/language-picker";
import { AvatarMenu } from "@/components/avatar-menu";
import { getRequestMessages } from "@/lib/i18n/server";
import { loadSignedInPersonalisation } from "@/lib/profile/load";
import { ShopMark } from "@/components/person-avatar";
import { AppearanceBootstrap } from "@/components/appearance-bootstrap";

function navLabel(id: string, messages: Awaited<ReturnType<typeof getRequestMessages>>["messages"]): string {
  const map: Record<string, string> = {
    home: messages.common.home,
    today: messages.nav.today,
    sell: messages.nav.sell,
    money: messages.nav.money,
    payments: "Payments",
    inventory: messages.nav.stockShort,
    orders: messages.nav.orders,
    customers: messages.nav.customers,
    riders: messages.nav.riders,
    suppliers: messages.nav.suppliersShort,
    supplies: messages.nav.supplies,
    approvals: messages.nav.approvalsShort,
    storefront: messages.nav.shop,
    plans: messages.nav.plans,
    "ai-team": messages.nav.talkShort,
    settings: messages.nav.settings,
  };
  return map[id] ?? id;
}

export async function DashboardShell({
  email,
  displayName,
  activeSection,
  notificationCount,
  children,
}: {
  email: string;
  displayName: string;
  activeSection: string;
  notificationCount?: number | null;
  children: ReactNode;
}) {
  const badges = await loadLauncherBadges();
  const { messages } = await getRequestMessages();
  const personal = await loadSignedInPersonalisation();
  const isHome = activeSection === "home";
  const app = isHome ? null : navItemById(activeSection === "overview" ? "today" : activeSection);
  const bellCount = typeof notificationCount === "number" ? notificationCount : badges.approvals;
  const showBellBadge = typeof bellCount === "number" && bellCount > 0;
  const ordersCount = badges.orders;
  const showOrdersBadge = typeof ordersCount === "number" && ordersCount > 0;
  const personName = personal?.displayName || displayName;
  const firstName = firstNameFrom(personName, messages.common.there);
  const avatarUrl = personal?.profile.avatarUrl ?? null;
  const shopName = personal?.shop.shopName || messages.public.shop;
  const shopLogo = personal?.shop.logoUrl ?? null;
  const appLabel = activeSection === "settings"
    ? messages.nav.settings
    : app
      ? navLabel(app.id, messages)
      : "XiAV";

  return (
    <main className={isHome ? "dashboard-layout dashboard-layout-home" : "dashboard-layout dashboard-layout-app"}>
      {personal ? (
        <AppearanceBootstrap
          accent={personal.profile.accent}
          textSize={personal.profile.textSize}
          voicePreference={personal.profile.voicePreference}
        />
      ) : null}
      <div className="africa-glow" aria-hidden="true">
        <AfricaOutline className="africa-glow-map africa-glow-map-one" />
        <AfricaOutline className="africa-glow-map africa-glow-map-two" />
      </div>
      <aside className="desktop-sidebar" aria-label={messages.common.shopApps}>
        <Link className="desktop-brand" href="/dashboard" aria-label={messages.common.xiavHome}>
          <ShopMark name={shopName} logoUrl={shopLogo} />
          <img src="/xiav-primary-logo.webp" alt="XiAV" width={148} height={52} />
        </Link>
        <nav className="desktop-nav">
          {SIDEBAR_ITEMS.map((item) => (
            <Link
              key={item.id}
              href={item.href}
              className={
                (isHome && item.id === "home") || activeSection === item.id
                  ? "desktop-nav-link desktop-nav-link-active"
                  : "desktop-nav-link"
              }
              aria-current={(isHome && item.id === "home") || activeSection === item.id ? "page" : undefined}
            >
              <AppGlyph id={item.id === "home" ? "home" : item.id} />
              {navLabel(item.id, messages)}
            </Link>
          ))}
          <Link
            href="/dashboard/settings"
            className={activeSection === "settings" ? "desktop-nav-link desktop-nav-link-active" : "desktop-nav-link"}
            aria-current={activeSection === "settings" ? "page" : undefined}
          >
            <AppGlyph id="plans" />
            {messages.nav.settings}
          </Link>
        </nav>
      </aside>

      <section className="dashboard-main">
        <header className="desktop-topbar">
          <form className="desktop-search" action="/dashboard/inventory" method="get">
            <SearchIcon />
            <input name="q" type="search" placeholder={messages.common.searchStock} aria-label={messages.common.searchStock} />
          </form>
          <p className="working-pill">{messages.common.workingForYou}</p>
          <LanguageGlobe />
          <Link className="icon-button" href="/dashboard/approvals" aria-label={showBellBadge ? messages.common.alertsWaiting.replace("{count}", String(bellCount)) : messages.common.alerts}>
            <BellIcon />
            {showBellBadge ? <span className="app-launcher-badge">{bellCount > 99 ? "99+" : bellCount}</span> : null}
          </Link>
          <AvatarMenu
            firstName={firstName}
            avatarUrl={avatarUrl}
            showName
            accountMenuLabel={messages.common.accountMenu}
            profileLabel={messages.settings.open}
            signOutLabel={messages.common.signOut}
            closeLabel={messages.common.close}
            title={messages.common.accountMenu}
          />
        </header>

        {isHome ? (
          <header className="home-topbar">
            <Link className="home-brand" href="/dashboard" aria-label={messages.common.xiavHome}>
              <ShopMark name={shopName} logoUrl={shopLogo} />
              <img src="/xiav-primary-logo.webp" alt="XiAV" width={132} height={46} />
            </Link>
            <div className="home-topbar-actions">
              <LanguageGlobe />
              <Link className="icon-button" href="/dashboard/approvals" aria-label={showBellBadge ? messages.common.alertsWaiting.replace("{count}", String(bellCount)) : messages.common.alerts}>
                <BellIcon />
                {showBellBadge ? <span className="app-launcher-badge">{bellCount > 99 ? "99+" : bellCount}</span> : null}
              </Link>
              <AvatarMenu
                firstName={firstName}
                avatarUrl={avatarUrl}
                accountMenuLabel={messages.common.accountMenu}
                profileLabel={messages.settings.open}
                signOutLabel={messages.common.signOut}
                closeLabel={messages.common.close}
                title={messages.common.accountMenu}
              />
            </div>
          </header>
        ) : (
          <header className="app-topbar">
            <Link className="app-back" href="/dashboard" aria-label={messages.common.backHome}>
              <BackIcon />
            </Link>
            <div className="app-topbar-title">
              {app ? (
                <span className="app-topbar-icon" style={{ background: app.color }}>
                  <AppGlyph id={app.id} />
                </span>
              ) : null}
              <div>
                <p className="app-topbar-name">{appLabel}</p>
                <p className="app-topbar-user">{personName}</p>
              </div>
            </div>
            <LanguageGlobe />
            <form action={signOutAction}>
              <button className="topbar-signout" type="submit">{messages.common.signOut}</button>
            </form>
          </header>
        )}

        <div className="dashboard-content">{children}</div>

        <nav className="phone-bottom-bar" aria-label={messages.common.phoneShortcuts}>
          <Link
            href="/dashboard"
            className={isHome ? "phone-bottom-link phone-bottom-link-active" : "phone-bottom-link"}
            aria-current={isHome ? "page" : undefined}
            aria-label={messages.common.home}
          >
            <HomeIcon />
            <span>{messages.common.home}</span>
          </Link>
          <Link
            href="/dashboard/orders"
            className={activeSection === "orders" ? "phone-bottom-link phone-bottom-link-active" : "phone-bottom-link"}
            aria-current={activeSection === "orders" ? "page" : undefined}
            aria-label={showOrdersBadge ? messages.nav.orders + ", " + ordersCount : messages.nav.orders}
          >
            <span className="phone-bottom-icon-wrap">
              <OrdersIcon />
              {showOrdersBadge ? <span className="app-launcher-badge">{ordersCount > 99 ? "99+" : ordersCount}</span> : null}
            </span>
            <span>{messages.nav.orders}</span>
          </Link>
          <Link className="phone-camera-button" href="/dashboard/storefront#sell" aria-label={messages.common.cameraList}>
            <CameraIcon />
          </Link>
          <Link
            href="/dashboard/ai-team"
            className={activeSection === "ai-team" ? "phone-bottom-link phone-bottom-link-active" : "phone-bottom-link"}
            aria-current={activeSection === "ai-team" ? "page" : undefined}
            aria-label={messages.common.talkToXiav}
          >
            <TalkIcon />
            <span>{messages.common.talk}</span>
          </Link>
          <Link
            href="/dashboard/settings"
            className={activeSection === "settings" || activeSection === "plans" ? "phone-bottom-link phone-bottom-link-active" : "phone-bottom-link"}
            aria-current={activeSection === "settings" || activeSection === "plans" ? "page" : undefined}
            aria-label={messages.common.more}
          >
            <MoreIcon />
            <span>{messages.common.more}</span>
          </Link>
        </nav>
        <span className="sr-only">{email}</span>
      </section>
    </main>
  );
}
