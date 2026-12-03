import { gql } from 'graphql-tag';

export const typeDefs = gql`
  extend schema @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  enum DeliveryType {
    DIGITAL
    POST
    COURIER
  }

  enum SubscriptionStatus {
    PENDING_PAYMENT
    ACTIVE
    CANCELLED
    EXPIRED
  }

  "Ссылка на сущность каталога: поля издания подставит catalog-service"
  type Publication @key(fields: "id", resolvable: false) {
    id: ID!
  }

  type Issue {
    number: Int!
    date: String!
  }

  type PriceQuote {
    basePrice: Float!
    deliveryFactor: Float!
    discountPercent: Int!
    total: Float!
  }

  "Подписка на издание. Имя Subscription в GraphQL занято корневым типом операций."
  type PressSubscription @key(fields: "id") {
    id: ID!
    userId: ID!
    publication: Publication!
    publicationTitle: String!
    startDate: String!
    endDate: String!
    months: Int!
    deliveryType: DeliveryType!
    deliveryAddress: String
    status: SubscriptionStatus!
    totalPrice: Float!
    createdAt: String!
    "График выхода номеров за период подписки"
    issues: [Issue!]!
  }

  input SubscriptionInput {
    publicationId: ID!
    months: Int!
    startDate: String!
    deliveryType: DeliveryType!
    deliveryAddress: String
  }

  type Query {
    mySubscriptions: [PressSubscription!]!
    subscription(id: ID!): PressSubscription
    allSubscriptions(status: SubscriptionStatus): [PressSubscription!]!
    quote(publicationId: ID!, months: Int!, deliveryType: DeliveryType!): PriceQuote!
  }

  type Mutation {
    createSubscription(input: SubscriptionInput!): PressSubscription!
    cancelSubscription(id: ID!): PressSubscription!
  }
`;
