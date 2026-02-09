#pragma once

#include <variant>
#include <vector>

class BloomRequestHandler;

// Temporary type until fully implemented
using Pointer = int;

/**
 * Result of command execution.
 * - std::monostate: for Add, Remove (no return value)
 * - bool: for MightContain
 * - std::vector<Pointer>: for PointQuery, RangeQuery
 */
using CommandResult = std::variant<std::monostate, bool, std::vector<Pointer>>;

class ICommand {
public:
    virtual ~ICommand() = default;

    /// Executes the command using the given receiver
    virtual void execute(BloomRequestHandler& receiver) = 0;

    /// Returns the result after execute(). Default is monostate.
    virtual CommandResult getResult() const { return std::monostate{}; }
};
