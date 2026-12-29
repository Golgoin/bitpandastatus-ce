"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

export default function CoffeePopup() {
  const [isOpen, setIsOpen] = useState(false);
  const [showCopySuccess, setShowCopySuccess] = useState(false);

  const togglePopup = () => {
    if (isOpen) {
      setIsOpen(false);
      setShowCopySuccess(false);
      return;
    }

    setIsOpen(true);
  };

  const closePopup = () => {
    setIsOpen(false);
    setShowCopySuccess(false);
  };

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closePopup();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  const copyAddress = () => {
    const address = process.env.NEXT_PUBLIC_CRYPTO_ADDRESS;
    if (address) {
      navigator.clipboard.writeText(address).then(() => {
        setShowCopySuccess(true);
        setTimeout(() => setShowCopySuccess(false), 1500);
      });
    }
  };

  return (
    <>
      <button
        type="button"
        className="mx-auto block min-h-11 max-xl:relative max-xl:bottom-2 cursor-pointer rounded-full transition-transform duration-200 motion-safe:hover:scale-105 xl:fixed xl:bottom-4 xl:right-4 xl:z-40"
        title="Support this project"
        aria-label="Support this project"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls="coffee-popup-dialog"
        onClick={togglePopup}
      >
        <Image
          src="/bmc-button.png"
          alt="Support this project"
          className="h-8 sm:h-12 w-auto rounded-full"
          width={172}
          height={48}
        />
      </button>

      {/* Popup Overlay */}
      {isOpen && (
        <div
          className="dialog-overlay"
          onClick={closePopup}
        >
          <div
            id="coffee-popup-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="coffee-popup-title"
            className="dialog-panel relative max-w-md overflow-y-auto p-(--inset) text-muted"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="icon-action absolute top-2 right-2 text-xl"
              onClick={closePopup}
              title="Close"
              aria-label="Close support popup"
            >
              &times;
            </button>
            <h2 id="coffee-popup-title" className="text-2xl font-bold text-brand mb-3 pr-12">
              Hi there :)
            </h2>
            <p className="text-sm leading-relaxed mb-4 text-muted">
              I hope you enjoy what you see on this page!
              <br />
              <br />
              If you would like to support my work, consider buying me an espresso (or
              two), because caffeine keeps the code alive :D
              <br />
              <br />
              You can either send a digital espresso to this EVM address or use
              the link to BuyMeACoffee below.
            </p>

            {process.env.NEXT_PUBLIC_CRYPTO_ADDRESS && (
              <div className="bg-inset rounded-lg flex items-center justify-center border border-edge group">
                <button
                  type="button"
                  className="w-full p-3 min-h-11 rounded-lg font-mono text-xs text-ink group-hover:text-brand truncate cursor-pointer"
                  onClick={copyAddress}
                >
                  {process.env.NEXT_PUBLIC_CRYPTO_ADDRESS}
                </button>
              </div>
            )}

            {showCopySuccess && (
              <div className="text-xs text-brand text-center mt-2">
                Address copied to clipboard!
              </div>
            )}

            {process.env.NEXT_PUBLIC_COFFEE_URL && (
              <div className="bg-inset rounded-lg flex items-center justify-center mt-2 border border-edge">
                <a
                  href={process.env.NEXT_PUBLIC_COFFEE_URL}
                  target="_blank"
                  className="flex w-full hover:opacity-90 transition-opacity justify-center"
                  rel="noopener noreferrer"
                >
                  <Image
                    src="/bmc-button.png"
                    alt="Support on external page"
                    className="h-12 w-auto text-ink"
                    width={172}
                    height={48}
                  />
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
