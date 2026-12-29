"use client";

import React from 'react';

const Footer: React.FC = () => {
    const socialXUrl = process.env.NEXT_PUBLIC_SOCIAL_X_URL;
    const socialXHandle = process.env.NEXT_PUBLIC_SOCIAL_X_HANDLE;

    if (!socialXUrl || !socialXHandle) return null;

    return (
        <footer className="w-full px-3 pb-4 sm:px-4">
            <div className="text-sm text-center text-ink">
                Created by{' '}
                <a className="text-brand hover:underline" href={socialXUrl} target="_blank" rel="noopener noreferrer">{socialXHandle}</a>
            </div>
        </footer>
    );
};

export default Footer;
