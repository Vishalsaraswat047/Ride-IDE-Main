export interface Feature {
  title: string;
  description: string;
  icon?: string;
}

export interface Testimonial {
  name: string;
  role: string;
  quote: string;
  avatar?: string;
}

export interface Plan {
  name: string;
  price: string;
  features: string[];
  mostPopular?: boolean;
}

export interface Integration {
  name: string;
  description: string;
  logo?: string;
}

export interface Course {
  title: string;
  description: string;
  duration: string;
  level: string;
}
