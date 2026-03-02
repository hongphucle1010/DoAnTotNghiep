#pragma once

#include "bloom/service/BloomService.hpp"

// Forward declarations for httplib
namespace httplib
{
    struct Request;
    struct Response;
    struct Server;
}

/**
 * HTTP controller: parses requests, calls service, writes responses.
 * SRP: Handles only HTTP translation (input parsing, output serialization).
 * OCP: New endpoints added via registerRoutes without modifying existing handlers.
 */
class BloomController
{
public:
    explicit BloomController(BloomService &service);

    /// Registers all bloom filter routes on the given server.
    void registerRoutes(httplib::Server &server);

private:
    void handleAdd(const httplib::Request &req, httplib::Response &res);
    void handleMightContain(const httplib::Request &req, httplib::Response &res);
    void handleRemove(const httplib::Request &req, httplib::Response &res);
    void handlePointQuery(const httplib::Request &req, httplib::Response &res);
    void handleRangeQuery(const httplib::Request &req, httplib::Response &res);

    BloomService &service_;
};
