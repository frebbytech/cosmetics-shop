'use client';

import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  Mail,
  MessageSquare,
  Plus,
  Printer,
  Send,
  Trash2,
} from 'lucide-react';
import type {
  AdminAlertDTO,
  AlertDispatchStatus,
  NotificationSettingsDTO,
  OrderDTO,
} from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

interface AdminAlertsTabProps {
  settings: NotificationSettingsDTO | null;
  alerts: AdminAlertDTO[];
  unreadCount: number;
  orders: OrderDTO[];
  savingSettings: boolean;
  sendingTest: boolean;
  onUpdateSettings: (patch: {
    emailEnabled?: boolean;
    smsEnabled?: boolean;
    customEmails?: string[];
    customPhones?: string[];
  }) => Promise<void>;
  onMarkRead: (alertId?: number) => Promise<void>;
  onSendTestAlert: () => Promise<void>;
  onOpenOrder: (order: OrderDTO) => void;
}

function formatDispatchLabel(status: AlertDispatchStatus): { text: string; toneClass: string } {
  switch (status) {
    case 'sent':
      return { text: 'Sent', toneClass: 'text-emerald-700' };
    case 'disabled':
      return { text: 'Turned Off', toneClass: 'text-[#5B5B5B]' };
    case 'not_configured':
      return { text: 'Env Not Set', toneClass: 'text-amber-700' };
    case 'no_recipients':
      return { text: 'No Recipients', toneClass: 'text-amber-700' };
    case 'failed':
      return { text: 'Failed', toneClass: 'text-red-600' };
  }
}

export function AdminAlertsTab({
  settings,
  alerts,
  unreadCount,
  orders,
  savingSettings,
  sendingTest,
  onUpdateSettings,
  onMarkRead,
  onSendTestAlert,
  onOpenOrder,
}: AdminAlertsTabProps) {
  const [emailInput, setEmailInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [inputError, setInputError] = useState<string | null>(null);

  const emailEnabled = settings?.emailEnabled ?? true;
  const smsEnabled = settings?.smsEnabled ?? true;

  const handleAddCustomEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = emailInput.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned)) {
      setInputError('Enter a valid email address.');
      return;
    }
    setInputError(null);
    const current = settings?.customEmails ?? [];
    if (current.includes(cleaned)) {
      setEmailInput('');
      return;
    }
    await onUpdateSettings({ customEmails: [...current, cleaned] });
    setEmailInput('');
  };

  const handleRemoveCustomEmail = async (email: string) => {
    const current = settings?.customEmails ?? [];
    await onUpdateSettings({ customEmails: current.filter((item) => item !== email) });
  };

  const handleAddCustomPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phoneInput.trim();
    const digits = cleaned.replace(/[\s\-().+]/g, '');
    if (!/^\d{7,15}$/.test(digits)) {
      setInputError('Enter a valid phone number (e.g. +233 24 000 0000 or 0240000000).');
      return;
    }
    setInputError(null);
    const current = settings?.customPhones ?? [];
    if (current.includes(cleaned)) {
      setPhoneInput('');
      return;
    }
    await onUpdateSettings({ customPhones: [...current, cleaned] });
    setPhoneInput('');
  };

  const handleRemoveCustomPhone = async (phone: string) => {
    const current = settings?.customPhones ?? [];
    await onUpdateSettings({ customPhones: current.filter((item) => item !== phone) });
  };

  const orderById = new Map(orders.map((o) => [o.id, o]));

  return (
    <div className="space-y-6">
      {/* Channel Toggle Cards */}
      <div className="grid gap-5 md:grid-cols-2">
        {/* Email Alerts Card */}
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pink-50 text-[#EE2D7A]">
                <Mail className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0C0C0C]">
                  Email Alerts (Gmail SMTP)
                </h2>
                <p className="mt-0.5 text-sm text-[#5B5B5B]">
                  Send new Cash on Delivery order notifications via Nodemailer Gmail SMTP.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={emailEnabled}
              aria-label="Toggle Email Alerts"
              disabled={savingSettings}
              onClick={() => onUpdateSettings({ emailEnabled: !emailEnabled })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
                emailEnabled ? 'bg-[#EE2D7A]' : 'bg-[#DADADA]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  emailEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F5EBE2] pt-3 text-sm">
            <span className="font-bold text-[#0C0C0C]">
              Status:{' '}
              <span className={emailEnabled ? 'text-emerald-700' : 'text-[#5B5B5B]'}>
                {emailEnabled ? 'Enabled' : 'Turned Off'}
              </span>
            </span>
            <span
              className={
                settings?.gmailConfigured ? 'font-semibold text-emerald-700' : 'text-amber-700'
              }
            >
              {settings?.gmailConfigured
                ? 'Gmail SMTP environment configured'
                : 'Needs GMAIL_SMTP_USER & GMAIL_SMTP_APP_PASSWORD in server env'}
            </span>
          </div>
        </div>

        {/* Arkesel SMS Alerts Card */}
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0C0C0C]">
                <MessageSquare className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#0C0C0C]">
                  SMS Alerts (Arkesel SMS API)
                </h2>
                <p className="mt-0.5 text-sm text-[#5B5B5B]">
                  Send instant SMS notifications when storefront COD orders arrive.
                </p>
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={smsEnabled}
              aria-label="Toggle SMS Alerts"
              disabled={savingSettings}
              onClick={() => onUpdateSettings({ smsEnabled: !smsEnabled })}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
                smsEnabled ? 'bg-[#EE2D7A]' : 'bg-[#DADADA]'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  smsEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F5EBE2] pt-3 text-sm">
            <span className="font-bold text-[#0C0C0C]">
              Status:{' '}
              <span className={smsEnabled ? 'text-emerald-700' : 'text-[#5B5B5B]'}>
                {smsEnabled ? 'Enabled' : 'Turned Off'}
              </span>
            </span>
            <span
              className={
                settings?.arkeselConfigured ? 'font-semibold text-emerald-700' : 'text-amber-700'
              }
            >
              {settings?.arkeselConfigured
                ? 'Arkesel API environment configured'
                : 'Needs ARKESEL_API_KEY in server env'}
            </span>
          </div>
        </div>
      </div>

      {/* Recipient Configuration */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Active Admin Recipients */}
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-5">
          <h3 className="text-base font-bold text-[#0C0C0C]">Active Admin Account Recipients</h3>
          <p className="mt-1 text-sm text-[#5B5B5B]">
            Enabled admin accounts automatically receive COD alerts using their profile email and
            phone. Manage admin phone numbers in Users &amp; Cashiers.
          </p>

          <div className="mt-4 divide-y divide-[#F5EBE2]">
            {!settings || settings.activeAdminContacts.length === 0 ? (
              <p className="py-4 text-sm text-[#5B5B5B]">No active admin accounts found.</p>
            ) : (
              settings.activeAdminContacts.map((admin) => (
                <div key={admin.id} className="py-2.5 text-sm">
                  <p className="font-bold text-[#0C0C0C]">{admin.name}</p>
                  <p className="text-[#464646]">{admin.email}</p>
                  <p className="font-mono-tabular text-[#5B5B5B]">
                    SMS: {admin.phone || 'No phone saved on profile'}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Custom Contacts */}
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-7 space-y-5">
          <div>
            <h3 className="text-base font-bold text-[#0C0C0C]">Additional Custom Alert Contacts</h3>
            <p className="mt-1 text-sm text-[#5B5B5B]">
              Add extra boutique manager emails or dispatch phones to receive COD order alerts.
            </p>
          </div>

          {inputError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-sm font-semibold text-red-700">
              {inputError}
            </div>
          )}

          <div className="grid gap-5 sm:grid-cols-2">
            {/* Custom Emails */}
            <div>
              <form onSubmit={handleAddCustomEmail} className="flex gap-2">
                <input
                  type="email"
                  value={emailInput}
                  onChange={(e) => setEmailInput(e.target.value)}
                  placeholder="alerts@beauten.com"
                  className="flex-1 rounded-xl border border-[#DADADA] px-3 py-2 text-sm focus:border-[#EE2D7A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0C0C0C] px-3 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </form>

              <ul className="mt-3 divide-y divide-[#F5EBE2]">
                {(settings?.customEmails ?? []).length === 0 ? (
                  <li className="py-2 text-sm text-[#707070]">No custom emails added.</li>
                ) : (
                  settings!.customEmails.map((em) => (
                    <li
                      key={em}
                      className="flex items-center justify-between gap-2 py-2 text-sm text-[#0C0C0C]"
                    >
                      <span className="truncate font-semibold">{em}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomEmail(em)}
                        className="rounded p-1 text-[#5B5B5B] hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${em}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>

            {/* Custom Phones */}
            <div>
              <form onSubmit={handleAddCustomPhone} className="flex gap-2">
                <input
                  type="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder="+233 24 000 0000"
                  className="flex-1 rounded-xl border border-[#DADADA] px-3 py-2 text-sm focus:border-[#EE2D7A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#0C0C0C] px-3 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </form>

              <ul className="mt-3 divide-y divide-[#F5EBE2]">
                {(settings?.customPhones ?? []).length === 0 ? (
                  <li className="py-2 text-sm text-[#707070]">No custom phones added.</li>
                ) : (
                  settings!.customPhones.map((ph) => (
                    <li
                      key={ph}
                      className="flex items-center justify-between gap-2 py-2 text-sm text-[#0C0C0C]"
                    >
                      <span className="font-mono-tabular font-semibold">{ph}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveCustomPhone(ph)}
                        className="rounded p-1 text-[#5B5B5B] hover:bg-red-50 hover:text-red-600"
                        aria-label={`Remove ${ph}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))
                )}
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* COD Order Alert Feed */}
      <div className="overflow-hidden rounded-2xl border border-[#E6E6E6] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E6E6] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <Bell className="h-4 w-4 text-[#EE2D7A]" />
            <div>
              <h3 className="text-base font-bold text-[#0C0C0C]">
                Cash on Delivery Order Alert Log
              </h3>
              <p className="text-sm text-[#5B5B5B] tabular-nums">
                {unreadCount} unread alert{unreadCount === 1 ? '' : 's'} · {alerts.length} total
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={sendingTest}
              onClick={onSendTestAlert}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C0C0C] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{sendingTest ? 'Dispatching...' : 'Send Test Alert'}</span>
            </button>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => onMarkRead()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DADADA] bg-white px-3.5 py-2 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                <span>Mark All Read</span>
              </button>
            )}
          </div>
        </div>

        {alerts.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-[#5B5B5B]">
            No Cash on Delivery alerts recorded yet. Storefront COD orders and test dispatches will
            appear here with Gmail SMTP and Arkesel SMS delivery logs.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6E6E6] bg-[#FAF9F6] text-[#5B5B5B]">
                <tr>
                  <th className="px-4 py-3 font-semibold">Order &amp; Time</th>
                  <th className="px-4 py-3 font-semibold">Customer &amp; Delivery</th>
                  <th className="px-4 py-3 font-semibold">Items</th>
                  <th className="px-4 py-3 font-semibold">Email (Gmail SMTP)</th>
                  <th className="px-4 py-3 font-semibold">SMS (Arkesel)</th>
                  <th className="px-4 py-3 text-right font-semibold">Due</th>
                  <th className="px-4 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5EBE2]">
                {alerts.map((alert) => {
                  const emailInfo = formatDispatchLabel(alert.emailStatus);
                  const smsInfo = formatDispatchLabel(alert.smsStatus);
                  const linkedOrder = alert.orderId ? orderById.get(alert.orderId) : undefined;

                  return (
                    <tr
                      key={alert.id}
                      className={alert.isRead ? 'hover:bg-[#FAF9F6]' : 'bg-pink-50/40'}
                    >
                      <td className="px-4 py-3 font-mono-tabular">
                        <div className="flex items-center gap-1.5">
                          {!alert.isRead && (
                            <span
                              className="h-2 w-2 shrink-0 rounded-full bg-[#EE2D7A]"
                              aria-label="Unread alert"
                            />
                          )}
                          <span className="font-bold text-[#0C0C0C]">{alert.orderNumber}</span>
                        </div>
                        <p className="mt-0.5 text-[#5B5B5B]">
                          {new Date(alert.createdAt).toLocaleString()}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-[#0C0C0C]">
                          {alert.customerName} · {alert.customerPhone}
                        </p>
                        <p className="text-[#5B5B5B]">{alert.shippingAddress}</p>
                      </td>
                      <td className="max-w-[220px] px-4 py-3 text-[#464646]">
                        <p className="line-clamp-2">{alert.itemsSummary}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className={`font-bold ${emailInfo.toneClass}`}>{emailInfo.text}</p>
                        <p className="max-w-[200px] truncate text-[#5B5B5B]" title={alert.emailDetail}>
                          {alert.emailDetail}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className={`font-bold ${smsInfo.toneClass}`}>{smsInfo.text}</p>
                        <p className="max-w-[200px] truncate text-[#5B5B5B]" title={alert.smsDetail}>
                          {alert.smsDetail}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0C0C0C]">
                        {formatCurrency(alert.totalCents)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {linkedOrder && (
                            <button
                              type="button"
                              onClick={() => {
                                if (!alert.isRead) {
                                  onMarkRead(alert.id);
                                }
                                onOpenOrder(linkedOrder);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                            >
                              <Printer className="h-3.5 w-3.5" />
                              <span>Order</span>
                            </button>
                          )}
                          {!alert.isRead && (
                            <button
                              type="button"
                              onClick={() => onMarkRead(alert.id)}
                              className="rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#5B5B5B] hover:text-[#0C0C0C]"
                            >
                              Mark Read
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
