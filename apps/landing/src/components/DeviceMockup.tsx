import React from 'react';

type DeviceMockupProps = {
  className?: string;
  image: string;
  mobileImage?: string;
  alt: string;
  label?: string;
};

export const DeviceMockup: React.FC<DeviceMockupProps> = ({ className = '', image, mobileImage, alt, label }) => (
  <div className={`device-mockup device-mockup-laptop ${className}`}>
    <div className="mockup-laptop-screen">
      <span className="mockup-camera" aria-hidden="true" />
      <div className="mockup-screen-content">
        <picture>
          {mobileImage && <source media="(max-width: 760px)" srcSet={mobileImage} />}
          <img src={image} alt={alt} />
        </picture>
      </div>
    </div>
    <div className="mockup-laptop-base" aria-hidden="true"><span /></div>
    {label && <span className="mockup-device-label">{label}</span>}
  </div>
);
