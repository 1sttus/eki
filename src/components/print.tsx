"use client";
export const PrintButton = ({ className = "btn" }: { className?: string }) => <button type="button" onClick={() => print()} className={className}>Print or save as PDF</button>;
