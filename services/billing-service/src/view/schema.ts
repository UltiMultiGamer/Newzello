import { gql } from 'graphql-tag';

export const typeDefs = gql`
  extend schema @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  enum PaymentStatus {
    SUCCEEDED
    FAILED
    REFUNDED
  }

  type Payment @key(fields: "id") {
    id: ID!
    subscription: PressSubscription!
    amount: Float!
    status: PaymentStatus!
    cardLast4: String!
    failureReason: String
    createdAt: String!
  }

  "billing-service дополняет сущность подписки списком платежей"
  type PressSubscription @key(fields: "id") {
    id: ID!
    payments: [Payment!]!
  }

  type Query {
    myPayments: [Payment!]!
  }

  type Mutation {
    paySubscription(subscriptionId: ID!, cardNumber: String!): Payment!
  }
`;
