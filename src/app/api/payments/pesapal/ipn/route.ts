import { NextRequest, NextResponse } from "next/server";
import { verifyPesapalPayment } from "@/lib/payments/verification";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Notification = {
  OrderNotificationType?: unknown;
  OrderTrackingId?: unknown;
  OrderMerchantReference?: unknown;
};

function readText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

async function processNotification(payload: Notification) {
  const notificationType = readText(payload.OrderNotificationType);
  const trackingId = readText(payload.OrderTrackingId);
  const merchantReference = readText(payload.OrderMerchantReference);

  if (notificationType !== "IPNCHANGE" || !trackingId || !merchantReference) {
    return NextResponse.json({
      orderNotificationType: notificationType,
      orderTrackingId: trackingId,
      orderMerchantReference: merchantReference,
      status: 500,
    }, { status: 500 });
  }

  try {
    await verifyPesapalPayment(merchantReference, trackingId);
    return NextResponse.json({
      orderNotificationType: notificationType,
      orderTrackingId: trackingId,
      orderMerchantReference: merchantReference,
      status: 200,
    });
  } catch {
    // Ask Pesapal to retry if the server could not verify or persist the state.
    return NextResponse.json({
      orderNotificationType: notificationType,
      orderTrackingId: trackingId,
      orderMerchantReference: merchantReference,
      status: 500,
    }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  return processNotification({
    OrderNotificationType: params.get("OrderNotificationType"),
    OrderTrackingId: params.get("OrderTrackingId"),
    OrderMerchantReference: params.get("OrderMerchantReference"),
  });
}

export async function POST(request: NextRequest) {
  let body: Notification;
  try {
    body = await request.json() as Notification;
  } catch {
    return NextResponse.json({ status: 500 }, { status: 400 });
  }
  return processNotification(body);
}
