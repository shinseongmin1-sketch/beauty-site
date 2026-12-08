"use client";

import { useFormStatus } from "react-dom";

// 삭제처럼 되돌리기 어려운 폼 전송 전에 한 번 더 묻는 버튼
export function ConfirmSubmitButton({
  children,
  message,
  className = "text-sm text-red-600 hover:underline",
}: {
  children: React.ReactNode;
  message: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className={`${className} disabled:opacity-60`}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {pending ? "처리 중…" : children}
    </button>
  );
}
