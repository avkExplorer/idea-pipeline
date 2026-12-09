const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

export const CloseIcon = () => <Icon d="M6 6l12 12M18 6L6 18" />;
export const PlusIcon = () => <Icon d="M12 5v14M5 12h14" />;
export const ArrowIcon = () => <Icon d="M5 12h14M13 6l6 6-6 6" />;
export const ClockIcon = () => <Icon d="M12 8v4l3 2M12 3a9 9 0 100 18 9 9 0 000-18z" />;
export const Logo = () => (
  <svg className="logo" viewBox="0 0 28 28" aria-hidden="true">
    <rect x="1" y="4" width="7" height="20" rx="2" fill="#64748b" /><rect x="10.5" y="4" width="7" height="13" rx="2" fill="#2563eb" /><rect x="20" y="4" width="7" height="8" rx="2" fill="#16a34a" />
  </svg>
);
