import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
}

const Card: React.FC<CardProps> = ({ children, className = 'px-(--inset) py-2' }) => {
  return (
    <div className={`status-panel ${className}`}>
      {children}
    </div>
  );
};

export default Card;
