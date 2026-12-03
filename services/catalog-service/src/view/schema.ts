import { gql } from 'graphql-tag';

export const typeDefs = gql`
  extend schema @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  enum PublicationType {
    MAGAZINE
    NEWSPAPER
  }

  enum Periodicity {
    DAILY
    WEEKLY
    BIWEEKLY
    MONTHLY
    QUARTERLY
  }

  type Publication @key(fields: "id") {
    id: ID!
    title: String!
    type: PublicationType!
    issn: String
    publisher: String!
    category: String!
    periodicity: Periodicity!
    "Среднее количество выпусков в месяц"
    issuesPerMonth: Float!
    pricePerMonth: Float!
    description: String!
    active: Boolean!
  }

  input PublicationFilter {
    type: PublicationType
    category: String
    search: String
    includeInactive: Boolean
  }

  input PublicationInput {
    title: String!
    type: PublicationType!
    issn: String
    publisher: String!
    category: String!
    periodicity: Periodicity!
    pricePerMonth: Float!
    description: String
  }

  type Query {
    publications(filter: PublicationFilter): [Publication!]!
    publication(id: ID!): Publication
    categories: [String!]!
  }

  type Mutation {
    createPublication(input: PublicationInput!): Publication!
    updatePublication(id: ID!, input: PublicationInput!): Publication!
    setPublicationActive(id: ID!, active: Boolean!): Publication!
  }
`;
