// TypeScript types for ParkFlow Pro data model

export type UserRole = "admin" | "owner";

export interface ParkFlowUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  ownerStatus?: OwnerStatus; // only set for role === "owner"
  createdAt?: Date;
}

export type OwnerStatus = "active" | "expired" | "suspended" | "pending";

export interface Owner {
  id: string;
  name: string;
  email: string;
  company?: string;
  status: OwnerStatus;
  subscriptionStart?: { seconds: number };
  subscriptionEnd?: { seconds: number };
  activeLots?: number;
  createdAt?: { seconds: number };
}

export interface OwnerPlan {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  pricePerMonth: number;
  durationMonths: number;
  totalAmount: number;
  startDate: { seconds: number };
  endDate: { seconds: number };
  status: "active" | "expired" | "cancelled";
  assignedBy: string; // admin uid
  createdAt: { seconds: number };
}

export interface ParkingLot {
  id: string;
  ownerId: string;
  name: string;
  location: string;
  address: string;
  totalSpots: number;
  occupiedSpots: number;
  evSpots?: { total: number; used: number };
  accessibleSpots?: { total: number; used: number };
  status: "active" | "inactive";
  imageUrl?: string;
  createdAt?: Date;
}

export interface Customer {
  id: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  carPlate: string;
  status: "active" | "expired";
  parkingLotId: string;
  parkingLotName: string;
  subscriptionEndDate?: Date;
  createdAt?: Date;
}

export interface Subscription {
  id: string;
  ownerId: string;
  customerId: string;
  customerName: string;
  carPlate: string;
  startDate: Date;
  endDate: Date;
  status: "active" | "expired" | "cancelled";
  planType: string;
  parkingLotId: string;
  parkingLotName?: string;
  amount?: number;
}

export interface ActivityItem {
  id: string;
  type: "subscription" | "payment" | "alert" | "support";
  title: string;
  description: string;
  timestamp: Date;
}
