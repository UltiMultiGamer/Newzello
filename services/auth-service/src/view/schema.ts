import { gql } from 'graphql-tag';

/** Представление (View) сервиса: контракт GraphQL, который видит шлюз. */
export const typeDefs = gql`
  extend schema @link(url: "https://specs.apollo.dev/federation/v2.3", import: ["@key"])

  enum Role {
    READER
    ADMIN
  }

  type User @key(fields: "id") {
    id: ID!
    email: String!
    name: String!
    role: Role!
    createdAt: String!
  }

  type AuthPayload {
    token: String!
    user: User!
  }

  type Query {
    "Текущий пользователь по токену"
    me: User
  }

  type Mutation {
    register(email: String!, password: String!, name: String!): AuthPayload!
    login(email: String!, password: String!): AuthPayload!
  }
`;
